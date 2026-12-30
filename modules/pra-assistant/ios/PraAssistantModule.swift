import ExpoModulesCore
import Foundation

#if canImport(FoundationModels)
import FoundationModels
#endif

// Bridge to Apple's on-device Foundation Models for the PRA assistant.
// Only SystemLanguageModel (on-device) is used: the PRA keeps all data on the phone,
// so Private Cloud Compute is deliberately not offered.
//
// The app retrieves, the model only phrases (plan §7.2, after the phase 0 spike): every
// request carries the facts the answer may use, and the model answers in a structure that
// names the facts it used. The app checks the answer against those facts before showing it.
public class PraAssistantModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PraAssistant")

    Function("availability") { () -> [String: Any] in
      return PraAssistantModule.availability()
    }

    // Phrases an answer. The app builds the prompt (facts, question, history) in the
    // language of the answer; the call is cancelled after `timeoutSeconds`.
    AsyncFunction("phrase") { (prompt: String, instructions: String, timeoutSeconds: Double) async throws -> [String: Any] in
      #if canImport(FoundationModels)
      if #available(iOS 26.0, *) {
        return try await PraAssistantModule.phrase(prompt: prompt, instructions: instructions, timeoutSeconds: timeoutSeconds)
      }
      #endif
      throw Exception(name: "ERR_UNAVAILABLE", description: "Foundation Models needs iOS 26 or later")
    }

    // Recognises a question: the model may only answer with one of `intents` (guided
    // generation), so it can choose the wrong one but never write anything else.
    AsyncFunction("classify") { (question: String, instructions: String, intents: [String], timeoutSeconds: Double) async throws -> [String: Any] in
      #if canImport(FoundationModels)
      if #available(iOS 26.0, *) {
        return try await PraAssistantModule.classify(question: question, instructions: instructions, intents: intents, timeoutSeconds: timeoutSeconds)
      }
      #endif
      throw Exception(name: "ERR_UNAVAILABLE", description: "Foundation Models needs iOS 26 or later")
    }

    // The sentence model that recognises questions (Core ML; IntentModel.swift).
    AsyncFunction("embed") { (ids: [Int]) throws -> [String: Any] in
      try IntentModel.embed(ids: ids)
    }
  }

  static func availability() -> [String: Any] {
    #if canImport(FoundationModels)
    if #available(iOS 26.0, *) {
      let model = SystemLanguageModel.default
      let languages = model.supportedLanguages
        .map { $0.maximalIdentifier }
        .sorted()
      switch model.availability {
      case .available:
        return ["status": "available", "languages": languages]
      case .unavailable(let reason):
        let r: String
        switch reason {
        case .deviceNotEligible: r = "deviceNotEligible"
        case .appleIntelligenceNotEnabled: r = "appleIntelligenceNotEnabled"
        case .modelNotReady: r = "modelNotReady"
        @unknown default: r = "unknown"
        }
        return ["status": "unavailable", "reason": r, "languages": languages]
      }
    }
    #endif
    return ["status": "unavailable", "reason": "osTooOld", "languages": [String]()]
  }

  #if canImport(FoundationModels)
  @available(iOS 26.0, *)
  static func phrase(prompt: String, instructions: String, timeoutSeconds: Double) async throws -> [String: Any] {
    let started = Date()
    let answer = try await withThrowingTaskGroup(of: PhrasedAnswer?.self) { group in
      group.addTask {
        let session = LanguageModelSession(model: SystemLanguageModel.default, instructions: instructions)
        do {
          // A bounded answer: a runaway generation would hold the model for every later question.
          let response = try await session.respond(
            to: prompt,
            generating: PhrasedAnswer.self,
            options: GenerationOptions(temperature: 0.2, maximumResponseTokens: 400)
          )
          return response.content
        } catch let error as LanguageModelSession.GenerationError {
          throw Exception(name: "ERR_GENERATION", description: PraAssistantModule.code(error))
        }
      }
      group.addTask {
        try await Task.sleep(nanoseconds: UInt64(timeoutSeconds * 1_000_000_000))
        return nil
      }
      // The first to finish wins; the other is cancelled.
      let first = try await group.next() ?? nil
      group.cancelAll()
      return first
    }
    guard let answer else {
      throw Exception(name: "ERR_TIMEOUT", description: "timeout")
    }
    return [
      "text": answer.text,
      "usedFacts": answer.usedFacts,
      "ms": Int(Date().timeIntervalSince(started) * 1000),
    ]
  }

  @available(iOS 26.0, *)
  static func classify(question: String, instructions: String, intents: [String], timeoutSeconds: Double) async throws -> [String: Any] {
    let started = Date()
    let intent = DynamicGenerationSchema(name: "Intent", anyOf: intents)
    let root = DynamicGenerationSchema(
      name: "Classification",
      properties: [DynamicGenerationSchema.Property(name: "intent", schema: intent)]
    )
    // The intent schema is inline in the property: listing it as a dependency as well would
    // define it twice.
    let schema = try GenerationSchema(root: root, dependencies: [])
    let chosen = try await withTimeout(seconds: timeoutSeconds) { () -> String in
      let session = LanguageModelSession(model: SystemLanguageModel.default, instructions: instructions)
      do {
        let response = try await session.respond(
          to: question,
          schema: schema,
          options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 40)
        )
        return try response.content.value(String.self, forProperty: "intent")
      } catch let error as LanguageModelSession.GenerationError {
        throw Exception(name: "ERR_GENERATION", description: PraAssistantModule.code(error))
      }
    }
    return ["intent": chosen, "ms": Int(Date().timeIntervalSince(started) * 1000)]
  }

  /// Runs `work`, or throws ERR_TIMEOUT when it takes longer than `seconds` (and cancels it).
  @available(iOS 26.0, *)
  static func withTimeout<T: Sendable>(seconds: Double, _ work: @escaping @Sendable () async throws -> T) async throws -> T {
    let result = try await withThrowingTaskGroup(of: T?.self) { group in
      group.addTask { try await work() }
      group.addTask {
        try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        return nil
      }
      let first = try await group.next() ?? nil
      group.cancelAll()
      return first
    }
    guard let result else { throw Exception(name: "ERR_TIMEOUT", description: "timeout") }
    return result
  }

  @available(iOS 26.0, *)
  static func code(_ error: LanguageModelSession.GenerationError) -> String {
    switch error {
    case .exceededContextWindowSize: return "exceededContextWindowSize"
    case .assetsUnavailable: return "assetsUnavailable"
    case .guardrailViolation: return "guardrailViolation"
    case .unsupportedGuide: return "unsupportedGuide"
    case .unsupportedLanguageOrLocale: return "unsupportedLanguageOrLocale"
    case .decodingFailure: return "decodingFailure"
    case .rateLimited: return "rateLimited"
    default: return "unknown"
    }
  }
  #endif
}

#if canImport(FoundationModels)
@available(iOS 26.0, *)
@Generable
struct PhrasedAnswer {
  @Guide(description: "The answer to the question, in plain language, using only the facts given. Two to four short sentences.")
  var text: String

  // No separate "answerable" flag: in the evaluation the model set it to false for most
  // questions its facts did answer. An answer that uses no facts is not shown.
  @Guide(description: "The ids of the facts the answer uses, exactly as written between the square brackets. Empty when the facts do not answer the question.", .maximumCount(8))
  var usedFacts: [String]
}
#endif
