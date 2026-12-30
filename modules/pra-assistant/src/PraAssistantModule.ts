import { NativeModule, requireNativeModule } from 'expo';

import type { Classification, Embedding, ModelAvailability, PhrasedAnswer } from './PraAssistant.types';

declare class PraAssistantModule extends NativeModule<{}> {
  availability(): ModelAvailability;
  /** Phrases an answer to `prompt`; rejects with ERR_TIMEOUT after `timeoutSeconds`. */
  phrase(prompt: string, instructions: string, timeoutSeconds: number): Promise<PhrasedAnswer>;
  /** Chooses one of `intents` (guided generation); rejects with ERR_TIMEOUT after `timeoutSeconds`. */
  classify(question: string, instructions: string, intents: string[], timeoutSeconds: number): Promise<Classification>;
  /** Runs the sentence model on a question's token ids; it opens the model on first use. */
  embed(ids: number[]): Promise<Embedding>;
}

export default requireNativeModule<PraAssistantModule>('PraAssistant');
