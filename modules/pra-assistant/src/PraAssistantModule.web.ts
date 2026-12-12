import { NativeModule, registerWebModule } from 'expo';

import type { AskResult, ModelAvailability } from './PraAssistant.types';

// There is no on-device model on the web; the app uses the scripted assistant there.
class PraAssistantModule extends NativeModule<{}> {
  availability(): ModelAvailability {
    return { status: 'unavailable', reason: 'notImplemented', languages: [] };
  }
  async ask(): Promise<AskResult> {
    throw new Error('The on-device model is not available on the web');
  }
}

export default registerWebModule(PraAssistantModule, 'PraAssistantModule');
