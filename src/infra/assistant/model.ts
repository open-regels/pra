// The on-device models behind the assistant (plan §7.2): the sentence model that recognises
// questions (Core ML on iOS, ONNX Runtime on Android), and the language model behind the developer
// options (Apple Foundation Models on iOS; elsewhere, or when it is off, missing or lacks the
// language, none). The shared AssistantService lives here too, so the assistant and its
// evaluation screen use the same options.

import { Platform } from 'react-native';

import { AssistantService } from '@/domain/assistant/service';
import type { OnDeviceModel, SentenceModel } from '@/domain/assistant/types';
import type { ModelAvailability } from '../../../modules/pra-assistant/src/PraAssistant.types';
import PraAssistant from '../../../modules/pra-assistant/src/PraAssistantModule';

let cached: ModelAvailability | null = null;

/** The model's availability, asked once per launch: it does not change while the app runs. */
export function modelAvailability(): ModelAvailability {
  if (cached) return cached;
  try {
    cached = PraAssistant.availability();
  } catch {
    cached = { status: 'unavailable', reason: 'notImplemented', languages: [] };
  }
  return cached;
}

/** Whether the model speaks a language: "nl" matches "nl-Latn-NL". */
export const speaks = (a: ModelAvailability, language: string) =>
  a.status === 'available' && a.languages.some((l) => l === language || l.startsWith(`${language}-`));

export const onDeviceModel: OnDeviceModel | null =
  Platform.OS === 'ios'
    ? {
        available: (language) => speaks(modelAvailability(), language),
        classify: (question, instructions, intents, timeoutSeconds) => PraAssistant.classify(question, instructions, intents, timeoutSeconds),
        phrase: (prompt, instructions, timeoutSeconds) => PraAssistant.phrase(prompt, instructions, timeoutSeconds),
      }
    : null;

/**
 * The sentence model; the native module opens it on first use, from the app's own files. In the
 * web demo it is downloaded (66 MB) on first use, so the assistant starts that when it opens;
 * <s></s> (ids 0 and 2) is the shortest input that loads it.
 */
export const sentenceModel: SentenceModel = {
  embed: (ids) => PraAssistant.embed(ids),
  prepare: Platform.OS === 'web' ? () => void PraAssistant.embed([0, 2]).catch(() => undefined) : undefined,
};

/** The assistant: the sentence model recognises questions; the language model options are off. */
export const assistant = new AssistantService(onDeviceModel, { recognise: 'sentences', phrase: false }, sentenceModel);
