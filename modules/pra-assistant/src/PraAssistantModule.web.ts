import { NativeModule, registerWebModule } from 'expo';

import type { Classification, Embedding, ModelAvailability, PhrasedAnswer } from './PraAssistant.types';

// There is no on-device model on the web; the app uses the scripted assistant there.
class PraAssistantModule extends NativeModule<{}> {
  availability(): ModelAvailability {
    return { status: 'unavailable', reason: 'notImplemented', languages: [] };
  }
  async phrase(): Promise<PhrasedAnswer> {
    throw new Error('The on-device model is not available on the web');
  }
  async classify(): Promise<Classification> {
    throw new Error('The on-device model is not available on the web');
  }
  async embed(): Promise<Embedding> {
    throw new Error('The sentence model is not available on the web');
  }
}

export default registerWebModule(PraAssistantModule, 'PraAssistantModule');
