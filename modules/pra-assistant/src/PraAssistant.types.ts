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

export type AskResult = {
  text: string;
  /** Topics the model looked up with the lookupServiceFact tool, in order. */
  toolCalls: string[];
  ms: number;
};
