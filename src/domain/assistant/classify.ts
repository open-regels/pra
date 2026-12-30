// Recognising a question with the on-device model (plan §7.2, after the phase 7 evaluation):
// the model chooses one of the fixed intents, through guided generation that allows nothing
// else. It never writes text the citizen sees; the scripted answer follows from its choice.
// The descriptions are in English for the model's sake; the questions may be in any language
// the model supports.

import type { Intent } from './types';

export const INTENT_DESCRIPTIONS: Record<Intent, string> = {
  greeting: 'a greeting, such as hello or good morning',
  thanks: 'thanking the assistant',
  about: 'what this app is, what it can do, or who the assistant is',
  start: 'how to begin using the app, or what the first step is',
  privacy: 'where the personal data goes, whether it is safe, who can see it, whether it is shared with the tax office',
  myData: 'viewing or changing personal details (date of birth, address, tax assessment) or using an example profile',
  addIncome: 'where or how to enter an income source, such as a pension, annuity, salary or benefit',
  result: 'the outcome of the tax check: whether the person pays extra or gets money back, how much, the forecast',
  why: 'why the outcome is what it is, or how it was calculated',
  whatToDo: 'what the person can do now, how to prevent paying extra, next steps, a provisional assessment',
  missing: 'which data is missing or incomplete',
  scenarios: 'the situations or scenarios A, B and C, and how they differ',
  contact: 'whom to call, a phone number, opening hours, speaking to a person',
  law: 'which law or article the calculation is based on',
  advice: 'asking for personal financial or tax advice: how to pay less tax, whether they should buy, sell, invest or cash in something',
  outOfScope: 'another government matter this app does not cover, such as allowances, benefits for children, a passport, DigiD or a driving licence',
  search: 'what a term about income tax or this scheme means, or another question about the content of this tax scheme',
  unknown: 'anything else, unrelated to this app, taxes or the government',
};

export const INTENTS = Object.keys(INTENT_DESCRIPTIONS) as Intent[];

export const CLASSIFY_INSTRUCTIONS = [
  'You sort questions that citizens ask the assistant of PRA, a Dutch government app that forecasts their income tax for 2026.',
  'Choose the one intent that fits the question best. The question may be in Dutch, English, French, Spanish or German.',
  'Intents:',
  ...INTENTS.map((i) => `- ${i}: ${INTENT_DESCRIPTIONS[i]}`),
].join('\n');

/** How long recognising may take before the keywords decide. */
export const CLASSIFY_TIMEOUT_SECONDS = 8;
