import { NativeModule, requireNativeModule } from 'expo';

import type { AskResult, ModelAvailability } from './PraAssistant.types';

declare class PraAssistantModule extends NativeModule<{}> {
  availability(): ModelAvailability;
  ask(prompt: string, instructions: string, facts: Record<string, string>): Promise<AskResult>;
}

export default requireNativeModule<PraAssistantModule>('PraAssistant');
