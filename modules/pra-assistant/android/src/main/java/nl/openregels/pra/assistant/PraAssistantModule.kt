package nl.openregels.pra.assistant

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Android: Gemini Nano (ML Kit GenAI) arrives in phase 9. Until then this module reports the
// language model as unavailable. The sentence model that recognises questions runs here as on
// iOS (IntentModel.kt).
class PraAssistantModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PraAssistant")

    Function("availability") {
      mapOf("status" to "unavailable", "reason" to "notImplemented", "languages" to emptyList<String>())
    }

    AsyncFunction("phrase") { _: String, _: String, _: Double -> unavailable() }

    AsyncFunction("classify") { _: String, _: String, _: List<String>, _: Double -> unavailable() }

    AsyncFunction("embed") { ids: List<Int> ->
      val context = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "The app context is not available", null)
      IntentModel.embed(context, ids)
    }
  }

  // Declared with a result type: Expo needs one, and a lambda that only throws has none.
  private fun unavailable(): Map<String, Any> =
    throw CodedException("ERR_UNAVAILABLE", "The on-device model is not available on Android yet", null)
}
