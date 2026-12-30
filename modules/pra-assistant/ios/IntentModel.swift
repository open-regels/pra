import CoreML
import ExpoModulesCore
import Foundation

// The sentence model that recognises the assistant's questions (plan §7.2): the app's
// tokenizer turns the question into token ids, this runs the model on them, and the app
// classifies the embedding. Everything stays on the phone.
//
// Core ML here, ONNX Runtime on Android (IntentModel.kt): the same model, exported twice by
// scripts/intent-model/build.py. ONNX Runtime's iOS library cannot be downloaded at the
// moment (microsoft/onnxruntime#34408); once it can, iOS can run the ONNX model as well.
enum IntentModel {
  private static let lock = NSLock()
  private static var model: MLModel?

  /** The compiled model, from the module's resource bundle; opened on first use. */
  private static func open() throws -> MLModel {
    lock.lock()
    defer { lock.unlock() }
    if let model { return model }
    // With a static framework the resource bundle sits in the app's main bundle.
    let bundles = [Bundle.main, Bundle(for: PraAssistantModule.self)]
    let url = bundles
      .compactMap { $0.url(forResource: "PraAssistantModels", withExtension: "bundle").flatMap(Bundle.init(url:)) }
      .compactMap { $0.url(forResource: "IntentModel", withExtension: "mlmodelc") }
      .first
    guard let url else {
      throw Exception(name: "ERR_NOT_FOUND", description: "The intent model is not in the app")
    }
    let configuration = MLModelConfiguration()
    // The CPU computes in 32 bits, as the model was evaluated; the Neural Engine would use 16.
    configuration.computeUnits = .cpuOnly
    let opened = try MLModel(contentsOf: url, configuration: configuration)
    model = opened
    return opened
  }

  /** The normalised embedding of one question, from its token ids. */
  static func embed(ids: [Int]) throws -> [String: Any] {
    let model = try open()
    let start = Date()
    let shape: [NSNumber] = [1, NSNumber(value: ids.count)]
    let tokens = try MLMultiArray(shape: shape, dataType: .int32)
    let mask = try MLMultiArray(shape: shape, dataType: .int32)
    for (i, id) in ids.enumerated() {
      tokens[i] = NSNumber(value: id)
      mask[i] = 1
    }
    let input = try MLDictionaryFeatureProvider(dictionary: ["input_ids": tokens, "attention_mask": mask])
    let output = try model.prediction(from: input)
    guard let values = output.featureValue(for: "embedding")?.multiArrayValue else {
      throw Exception(name: "ERR_MODEL", description: "The intent model gave no embedding")
    }
    let embedding = (0..<values.count).map { values[$0].doubleValue }
    return ["embedding": embedding, "ms": Int(Date().timeIntervalSince(start) * 1000)]
  }
}
