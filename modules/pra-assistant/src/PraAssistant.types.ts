export type ModelAvailability = {
  status: 'available' | 'unavailable';
  /** Why the on-device model cannot be used, when status is 'unavailable'. */
  reason?:
    | 'deviceNotEligible'
    | 'appleIntelligenceNotEnabled'
    | 'modelNotReady'
    | 'osTooOld'
    | 'notImplemented'
    | 'unknown';
  /** BCP 47 identifiers of the languages the model supports. */
  languages: string[];
};

/** The intent the model chose from the given list. */
export type Classification = { intent: string; ms: number };

/** The model's structured answer: the text and the facts it says it used. */
export type PhrasedAnswer = {
  text: string;
  /** Empty when the model found that the facts do not answer the question. */
  usedFacts: string[];
  ms: number;
};

/** The sentence model's embedding of a question (normalised), and how long it took. */
export type Embedding = { embedding: number[]; ms: number };
