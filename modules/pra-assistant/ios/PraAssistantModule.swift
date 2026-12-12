import ExpoModulesCore
import Foundation

#if canImport(FoundationModels)
import FoundationModels
#endif

// Bridge to Apple's on-device Foundation Models for the PRA assistant.
// Only SystemLanguageModel (on-device) is used: the PRA keeps all data on the phone,
// so Private Cloud Compute is deliberately not offered.
public class PraAssistantModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PraAssistant")

    Function("availability") { () -> [String: Any] in
      return PraAssistantModule.availability()
    }

    // Phase 0 spike: one prompt, with one tool that looks up facts passed in from JavaScript.
    AsyncFunction("ask") { (prompt: String, instructions: String, facts: [String: String]) async throws -> [String: Any] in
      #if canImport(FoundationModels)
      if #available(iOS 26.0, *) {
        return try await PraAssistantModule.ask(prompt: prompt, instructions: instructions, facts: facts)
      }
      #endif
      throw Exception(name: "ERR_UNAVAILABLE", description: "Foundation Models needs iOS 26 or later")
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
  static func ask(prompt: String, instructions: String, facts: [String: String]) async throws -> [String: Any] {
    let log = ToolLog()
    let tool = LookupServiceFact(facts: facts, log: log)
    let session = LanguageModelSession(tools: [tool], instructions: instructions)
    let started = Date()
    let response = try await session.respond(to: prompt)
    return [
      "text": response.content,
      "toolCalls": log.calls,
      "ms": Int(Date().timeIntervalSince(started) * 1000),
    ]
  }
  #endif
}

final class ToolLog: @unchecked Sendable {
  private let lock = NSLock()
  private var _calls: [String] = []
  var calls: [String] { lock.lock(); defer { lock.unlock() }; return _calls }
  func add(_ s: String) { lock.lock(); _calls.append(s); lock.unlock() }
}

#if canImport(FoundationModels)
@available(iOS 26.0, *)
struct LookupServiceFact: Tool {
  let name = "lookupServiceFact"
  let description =
    "Looks up an official fact about a government service in the PRA app. Use it for every factual question; never guess."

  @Generable
  struct Arguments {
    @Guide(description: "The topic to look up, one of the known topic keys")
    var topic: String
  }

  let facts: [String: String]
  let log: ToolLog

  func call(arguments: Arguments) async throws -> String {
    log.add(arguments.topic)
    if let fact = facts[arguments.topic] { return fact }
    return "Unknown topic. Known topics: " + facts.keys.sorted().joined(separator: ", ")
  }
}
#endif
