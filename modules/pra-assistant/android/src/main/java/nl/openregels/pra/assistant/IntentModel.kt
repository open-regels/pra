package nl.openregels.pra.assistant

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import java.nio.LongBuffer

// The sentence model that recognises the assistant's questions (plan §7.2): the app's
// tokenizer turns the question into token ids, this runs the ONNX model on them, and the app
// classifies the embedding. Everything stays on the phone. iOS runs the same model as Core ML
// (IntentModel.swift), until ONNX Runtime's iOS library can be downloaded again.
object IntentModel {
  private var session: OrtSession? = null

  /** The model from the module's assets (intent-minilm.onnx), opened on first use. */
  @Synchronized
  private fun open(context: Context): OrtSession =
    session ?: run {
      val bytes = context.assets.open("intent-minilm.onnx").use { it.readBytes() }
      val options = OrtSession.SessionOptions().apply {
        setIntraOpNumThreads(1)
        setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
      }
      OrtEnvironment.getEnvironment().createSession(bytes, options).also { session = it }
    }

  /** The normalised embedding of one question, from its token ids. */
  fun embed(context: Context, ids: List<Int>): Map<String, Any> {
    val session = open(context)
    val env = OrtEnvironment.getEnvironment()
    val start = System.currentTimeMillis()
    val shape = longArrayOf(1, ids.size.toLong())
    OnnxTensor.createTensor(env, LongBuffer.wrap(ids.map { it.toLong() }.toLongArray()), shape).use { tokens ->
      OnnxTensor.createTensor(env, LongBuffer.wrap(LongArray(ids.size) { 1L }), shape).use { mask ->
        session.run(mapOf("input_ids" to tokens, "attention_mask" to mask)).use { result ->
          @Suppress("UNCHECKED_CAST")
          val embedding = (result.get(0).value as Array<FloatArray>)[0].map { it.toDouble() }
          return mapOf("embedding" to embedding, "ms" to (System.currentTimeMillis() - start).toInt())
        }
      }
    }
  }
}
