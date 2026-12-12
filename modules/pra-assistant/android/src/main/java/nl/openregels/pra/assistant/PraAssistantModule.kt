package nl.openregels.pra.assistant

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Android: Gemini Nano (ML Kit GenAI) arrives in phase 9. Until then the app uses the
// scripted assistant, so this module reports the model as unavailable.
class PraAssistantModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PraAssistant")

    Function("availability") {
      mapOf("status" to "unavailable", "reason" to "notImplemented", "languages" to emptyList<String>())
    }

    AsyncFunction("ask") { _: String, _: String, _: Map<String, String> ->
      throw CodedException("ERR_UNAVAILABLE", "The on-device model is not available on Android yet", null)
    }
  }
}
