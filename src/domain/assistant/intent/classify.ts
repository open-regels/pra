// From a question's embedding to an intent (plan §7.2): a logistic regression trained by
// scripts/intent-model/build.py on phrasings in six languages, none of them in the
// evaluation set, with the embeddings of both exports of the model (Core ML on iOS, ONNX on
// Android). On that set it chose right 223 times in 240 on iOS and 224 on Android
// (docs/spikes.md §5.2).

import type { Intent } from '../types';
import classifier from './classifier.json';

/**
 * Below this confidence the app does not trust the model's choice: it tries the keywords,
 * then the content search, and otherwise asks which question was meant. On the evaluation
 * set, 229 of 240 questions reach it on iOS, and 218 of those are right; 231 and 219 on Android.
 */
export const CONFIDENCE = 0.4;

export type Scored = { intent: Intent; p: number };

/** Every intent with its probability, the most likely first. */
export function rankIntents(embedding: number[]): Scored[] {
  const logits = classifier.weights.map((row, k) => row.reduce((s, w, i) => s + w * embedding[i], classifier.bias[k]));
  const max = Math.max(...logits);
  const exp = logits.map((l) => Math.exp(l - max));
  const sum = exp.reduce((a, b) => a + b, 0);
  return classifier.intents.map((intent, k) => ({ intent: intent as Intent, p: exp[k] / sum })).sort((a, b) => b.p - a.p);
}
