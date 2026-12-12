// DecisionBinding (plan §4.3): which DMN decision computes a service, how My Data fills its
// inputs, and how its output becomes a TestResult. Declarative JSON that comes with the
// service content, so a second service needs content, not an app release.
//
// The input spec mirrors the DMN's input structure. Each leaf says where its value comes from:
//   { "field": "D02" }                      a My Data field (null when empty; never 0)
//   { "source": "id" | "herkomst" }         inside a collection: the source's own id or herkomst
//   { "system": "peildatum" | "taxYear" }   the reference date of the data, and its year
//   { "confirmation": "incomeList" }        the user's completeness confirmation (true/false)
//   { "option": "scenarioBInstantie" }      a what-if choice from the context (null if not set)
// A field leaf may add "required": true (the engine is not called while it is empty) and
// "transform": "payerAlias" (pa's per-calculation payer aliases P1, P2, …).

import type { FieldId } from '../mydata/catalogue';

export type InputLeaf =
  | { field: FieldId; required?: boolean; transform?: 'payerAlias' }
  | { source: 'id' | 'herkomst' }
  | { system: 'peildatum' | 'taxYear' }
  | { confirmation: 'incomeList' }
  | { option: string };

export type CollectionSpec = { collection: 'incomeSources'; item: Record<string, InputLeaf>; required?: boolean };

export type InputSpec = InputLeaf | CollectionSpec | { [key: string]: InputSpec };

/** Paths into the decision output, dot-separated. */
export type OutputSpec = {
  /** The DMN's own status code, mapped to a card state by `statusMap`. */
  status: string;
  statusMap: Record<string, 'computed' | 'missingData' | 'notApplicable'>;
  /** Statuses that are an indication rather than a final figure. */
  indicative?: string[];
  /** A list of `{ code, bronId? }`: data the DMN reports missing. */
  missing?: string;
  /** A list of `{ code, bronId? }`: why the outcome is indicative. */
  reasons?: string;
  /** A boolean: false means the service does not apply. */
  inScope?: string;
  scopeReason?: string;
  /** A list of action codes; their texts come from the explanation content. */
  actions?: string;
  /**
   * When the outcome asks the citizen to act (the red card of the 2024 design): the value
   * at `path` is one of `values`. For pa: scenario A ends in an amount to pay.
   */
  attention?: { path: string; values: string[] };
  /** Output keys that make up the trace (sub-decisions with their legal basis in the content). */
  trace?: string[];
};

export type DecisionBinding = {
  /** The decision key in the DMN, and in Operaton. */
  decisionKey: string;
  /** Pin a version; omitted means the latest (plan §5, "Which version"). */
  version?: number;
  inputs: Record<string, InputSpec>;
  outputs: OutputSpec;
};

export const isLeaf = (s: InputSpec): s is InputLeaf =>
  'field' in s || 'source' in s || 'system' in s || 'confirmation' in s || 'option' in s;
export const isCollection = (s: InputSpec): s is CollectionSpec => 'collection' in s;
