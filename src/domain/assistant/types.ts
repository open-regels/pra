// The assistant (plan §7): one interface, whatever produces the words. The app retrieves the
// facts for a question itself; a provider only phrases them, and the scripted provider
// phrases them without a model.

import type { ExplanationDocument, ServiceDocument, ServiceSummary } from '../content/types';
import type { RenderEnv } from '../content/render';
import type { TestResult } from '../rules/test-result';

export type Intent =
  | 'greeting'
  | 'thanks'
  | 'about'
  | 'start'
  | 'privacy'
  | 'myData'
  | 'addIncome'
  | 'result'
  | 'why'
  | 'whatToDo'
  | 'missing'
  | 'scenarios'
  | 'contact'
  | 'law'
  | 'advice'
  | 'outOfScope'
  | 'search'
  | 'unknown';

/** One piece of information an answer may use, with where it comes from. */
/** `essential`: an answer that uses this fact must keep its numbers (the outcome's amount). */
export type Fact = { id: string; text: string; source?: Link; essential?: boolean };

/** A place in the app (path) or on the web (https:, tel:). */
export type Link = { label: string; href: string };

export type Answer = {
  intent: Intent;
  text: string;
  facts: Fact[];
  /** Where to go next: screens in the app, or a phone number. */
  links: Link[];
  /** Questions to ask next, shown as chips. */
  suggestions: string[];
  provider: 'scripted' | 'model';
  /** Why the scripted text was shown although a model is available. */
  fallback?: 'scriptedIntent' | 'notAnswerable' | 'unverified' | 'timeout' | 'modelError';
  ms?: number;
  /** What the model wrote, also when it was not shown: for the evaluation screen only. */
  model?: { text: string; usedFacts: string[] };
  recognition?: Recognition;
};

/** A service as the assistant knows it: its texts and the latest check. */
export type ServiceKnowledge = {
  summary: ServiceSummary;
  service: ServiceDocument | null;
  explanation: ExplanationDocument | null;
  result: TestResult | null;
  env: RenderEnv | null;
};

export type Translate = (key: string, options?: Record<string, unknown>) => string;

export type AssistantContext = {
  language: string;
  t: Translate;
  myDataFilled: boolean;
  services: ServiceKnowledge[];
  /** The service the assistant was opened from, if any. */
  focus?: string;
};

/** A turn earlier in the conversation, for the model's context. */
export type Turn = { role: 'user' | 'assistant'; text: string };

/** How the question was recognised, and what the other ways would have said. */
export type Recognition = {
  /** `sentences`: the sentence model; `model`: the on-device language model (developer option). */
  by: 'sentences' | 'model' | 'keywords';
  /** The intent the keywords (and the content search) give. */
  keywordIntent: Intent;
  /** The sentence model's most likely intent and its probability, when it ran. */
  sentenceIntent?: Intent;
  confidence?: number;
  /** When the sentence model was unsure: the intents it found most likely, to ask which was meant. */
  alternatives?: Intent[];
  /** The intent the model chose, when it was asked. */
  modelIntent?: Intent;
  ms?: number;
  /** Why the model's choice was not used. */
  error?: 'timeout' | 'modelError' | 'invalid';
  /** The model's error message, for the evaluation screen. */
  detail?: string;
};

/**
 * The sentence model that recognises questions (plan §7.2): it turns token ids into a
 * normalised embedding. Rejects when it cannot run.
 */
export interface SentenceModel {
  embed(ids: number[]): Promise<{ embedding: number[]; ms: number }>;
  /** Starts loading the model ahead of the first question, where loading takes long (the web). */
  prepare?(): void;
}

/** The on-device model, as the assistant needs it. */
export interface OnDeviceModel {
  /** Whether the model can be used in this language now. */
  available(language: string): boolean;
  /** Chooses one of `intents`; rejects when the model fails or takes longer than `timeoutSeconds`. */
  classify(question: string, instructions: string, intents: Intent[], timeoutSeconds: number): Promise<{ intent: string; ms: number }>;
  /** Rejects when the model fails or takes longer than `timeoutSeconds`. */
  phrase(prompt: string, instructions: string, timeoutSeconds: number): Promise<{ text: string; usedFacts: string[]; ms: number }>;
}
