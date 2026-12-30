// DecisionBinding (plan §4.3): which DMN decision computes a service, how My Data fills its
// inputs, and how its output becomes a TestResult. Declarative JSON that comes with the
// service content, so a second service needs content, not an app release.
//
// The input spec mirrors the DMN's input structure. Each leaf says where its value comes from:
//   { "field": "D02" }                      a My Data field (null when empty; never 0)
//   { "source": "id" | "herkomst" }         inside a collection: the source's own id or herkomst
//   { "system": "peildatum" | "taxYear" }   the reference date of the data, and its year
//   { "system": "today" }                   today's date (e.g. the date of an application)
//   { "constant": 0 }                       a fixed value the citizen cannot know
//   { "confirmation": "incomeList" }        the user's completeness confirmation (true/false)
//   { "option": "scenarioBInstantie" }      a what-if choice from the context (null if not set)
// A field leaf may add "required": true (the engine is not called while it is empty),
// "transform": "payerAlias" (pa's per-calculation payer aliases P1, P2, …), or "map": a
// conversion table from My Data's value to the rule set's (keys compared without case), with
// "default" for a value not in the table. The table is how a service states that its input
// is the same fact as a My Data field in another form (plan phase 8a).
//
// A field is a My Data field: one of the app's own (FieldId), or one a binding declares in
// `fields`. Bindings that declare the same id share the field, so one answer serves both.

import type { FieldType } from '../mydata/catalogue';
import type { Value } from '../mydata/mydata';

export type InputLeaf =
  | { field: string; required?: boolean; transform?: 'payerAlias'; map?: Record<string, Value>; default?: Value }
  | { source: 'id' | 'herkomst' }
  | { system: 'peildatum' | 'taxYear' | 'today' }
  | { confirmation: 'incomeList' }
  | { option: string }
  | { constant: Value };

export type CollectionSpec = { collection: 'incomeSources'; item: Record<string, InputLeaf>; required?: boolean };

export type InputSpec = InputLeaf | CollectionSpec | { [key: string]: InputSpec };

/** Paths into the decision output, dot-separated. */
export type OutputSpec = {
  /**
   * The DMN's own status code, mapped to a card state by `statusMap`. Without it, an output
   * that is in scope (`inScope`) is a computed result.
   */
  status?: string;
  statusMap?: Record<string, 'computed' | 'missingData' | 'notApplicable'>;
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

/**
 * A My Data field a service needs that the app does not have (plan phase 8a). Its labels
 * come with the service's content (`fields` in the service document).
 */
export type DeclaredField = {
  /** A stable concept name, e.g. `woning.relatie`; services that use the same id share it. */
  id: string;
  type: Exclude<FieldType, 'postcode'>;
  /** For 'code' fields: the allowed values. */
  options?: string[];
};

export type DecisionBinding = {
  /** The decision key in the DMN, and in Operaton: it finds the DMN. */
  decisionKey: string;
  /**
   * The decisions to evaluate, when not just `decisionKey`. Their result entries are merged
   * into one output, by output name (for decision tables with several outputs).
   */
  decisions?: string[];
  /** Fields this service adds to My Data. */
  fields?: DeclaredField[];
  /**
   * When the service applies, as far as My Data can tell before anything is asked: a mapped
   * input that has a value other than `equals` makes the service not applicable, with
   * `reason` as its scope reason. An empty input decides nothing.
   */
  appliesWhen?: { input: string; equals: Value; reason: string }[];
  /** Pin a version; omitted means the latest (plan §5, "Which version"). */
  version?: number;
  inputs: Record<string, InputSpec>;
  outputs: OutputSpec;
};

export const isLeaf = (s: InputSpec): s is InputLeaf =>
  'field' in s || 'source' in s || 'system' in s || 'confirmation' in s || 'option' in s || 'constant' in s;
export const isCollection = (s: InputSpec): s is CollectionSpec => 'collection' in s;
