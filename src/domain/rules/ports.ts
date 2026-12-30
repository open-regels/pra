// Interfaces the domain needs from the outside (plan §4.1: infra implements, domain declares).

/** A DMN document as retrieved, with where and when it came from. */
export type LoadedRules = {
  decisionKey: string;
  /** Operaton's version number of the decision. */
  version: number;
  xml: string;
  /** The CPRMV publication id it was fetched with. */
  publicationId: string;
  /** network: fetched now; cache: stored earlier (possibly not re-checked because offline). */
  origin: 'network' | 'cache';
  fetchedAt: string;
  /** When the latest version was last confirmed with the server. */
  checkedAt: string;
};

export type RuleRequest = { decisionKey: string; version?: number };

export interface RuleSource {
  /**
   * The DMN for a decision: from the cache when it is recent enough, otherwise the latest (or
   * the pinned) version through CPRMV. With `forceCheck`, always asks the server for the
   * latest version (checkForModelUpdates). Falls back to the cache when offline.
   */
  load(req: RuleRequest, opts?: { forceCheck?: boolean }): Promise<LoadedRules>;
}

export class RulesUnavailableError extends Error {
  constructor(
    public readonly decisionKey: string,
    public readonly cause: unknown,
  ) {
    super(`The rules for ${decisionKey} cannot be retrieved now: ${String(cause)}`);
  }
}

export type Evaluation = {
  /** The decision's single result entry, or null. */
  output: Record<string, unknown> | null;
  /** Engine failures that did not stop the evaluation (FEEL errors in sub-expressions). */
  failures: string[];
  parseMs: number;
  evaluateMs: number;
};

export interface DecisionEngine {
  /**
   * Evaluates the rules' decision (`rules.decisionKey`): its single result. With `decisions`,
   * evaluates each of them and merges their result entries by output name.
   */
  evaluate(rules: LoadedRules, inputs: Record<string, unknown>, decisions?: string[]): Evaluation;
}
