// The service register's documents (plan §6), as the app reads them. They are compact
// JSON-LD (content/context.jsonld maps every key to CPSV-AP / CPRMV terms), but the app
// reads them as plain JSON: keys are stable, `@context` is ignored.
//
// One document per language. Texts are in the organisation's own voice and register (the
// Belastingdienst writes "u"); the app's je/u setting applies to the app's own texts only.

import type { DecisionBinding } from '../rules/binding';

/** draft: source text not yet reviewed (pa's copy awaits its B1 review); machine-translated: a translation nobody has checked. */
export type ReviewStatus = 'reviewed' | 'draft' | 'machine-translated';

export type Organisation = { id?: string; name: string };

export type ServiceSummary = {
  /** The service's IRI. */
  id: string;
  /** Short stable identifier, used in the app's routes and storage. */
  identifier: string;
  title: string;
  description: string;
  competentAuthority: Organisation;
  /** From when the service applies; without it, from no particular day (the register gives no period). */
  validFrom?: string;
  /** Exclusive, as CPRMV's validUntil: on this day it is no longer valid. */
  validUntil?: string;
  /** Who publishes these texts; not necessarily the competent authority. */
  publisher: Organisation;
  /** Theme IRIs (TOP list), see ThemeScheme. */
  thematicAreas: string[];
  /** Life event IRIs (EU life events, or Dutch ones under them), see LifeEventScheme. */
  lifeEvents: string[];
  /** The decision model this service produces (cprmv:isOutputOf, inverted). */
  output: { type: 'cprmv:DecisionModel'; decisionKey: string };
};

export type ServiceCatalog = {
  language: string;
  reviewStatus: ReviewStatus;
  services: ServiceSummary[];
};

export type OpeningHours = { days: string; opens: string; closes: string };

export type ContactPoint = {
  name: string;
  telephone?: string;
  telephoneAbroad?: string;
  openingHours?: OpeningHours[];
  contactPage?: string;
  description?: string;
};

/**
 * A law or regulation. `identifier`: its id in the official collection: a BWB id (national
 * law, wetten.overheid.nl) or a CVDR id (provinces, municipalities and water boards,
 * lokaleregelgeving.overheid.nl). The CPRMV API takes both.
 */
export type LegalResource = { title: string; identifier?: string; uri: string };

/** A link to one article of a law or regulation. */
export type ArticleLink = { title: string; uri: string };

/** The words for a field a service declares in its binding (DeclaredField). */
export type FieldLabels = { label: string; hint?: string; options?: Record<string, string> };

export type ServiceDocument = ServiceSummary & {
  language: string;
  reviewStatus: ReviewStatus;
  contactPoints: ContactPoint[];
  legalResources: LegalResource[];
  /** Labels of the fields the service's binding declares, by field id. */
  fields?: Record<string, FieldLabels>;
};

// ---- explanation content ----

/** Where a template placeholder gets its value. */
export type ValueSpec =
  | { output: string; format?: ValueFormat; codes?: string }
  | { parameter: string; format?: ValueFormat }
  /** The payer name of the item being explained (a missing item or reason with a source). */
  | { payer: 'item' }
  /** Payer names of a list of source ids in the output, joined as a list. */
  | { payers: string }
  /** Payer names of the sources the result reports missing data for. */
  | { payers: 'missing' }
  /** The month after the reference date, by name. */
  | { system: 'monthAfterPeildatum' };

export type ValueFormat = 'euro' | 'euroCents' | 'percent' | 'number' | 'code' | 'text';

/** A text with `{placeholders}`; `fallback` is used when a placeholder has no value. */
export type Template = { text: string; fallback?: string };
export type TemplateLike = string | Template;

export type Section = { id: string; title: string; body: string };

export type ActionText = { title: string; text: TemplateLike; linkText?: string; href?: string };

export type RuleText = {
  description: string;
  legalBasis: string;
  /** The `identifier` of one of the service's legal resources (a BWB or CVDR id). */
  legalResource?: string;
  /** The articles this rule applies, linked; without them the link goes to the whole law. */
  articles?: ArticleLink[];
  outcome?: TemplateLike;
};

export type ExplanationDocument = {
  /** The service it explains (cprmv:explains). */
  explains: string;
  language: string;
  reviewStatus: ReviewStatus;
  readingTimeMinutes: number;
  /** The result screen's title. */
  resultTitle: string;
  /** The result's headline, chosen by the code at `output` (e.g. BIJBETALEN). */
  summary: { output: string; texts: Record<string, TemplateLike> };
  sections: Section[];
  values: Record<string, ValueSpec>;
  /** Code tables for `format: 'code'`. */
  codes: Record<string, Record<string, string>>;
  status: Record<'computed' | 'indicative' | 'missingData' | 'notApplicable' | 'error' | 'rulesUnavailable', { title: string; body: string }>;
  scope: Record<string, string>;
  reasons: Record<string, TemplateLike>;
  missing: Record<string, TemplateLike>;
  steps: { id: string; title: string; text: TemplateLike }[];
  scenarios: Record<string, { title: string; text?: TemplateLike }>;
  actions: Record<string, ActionText>;
  rules: Record<string, RuleText>;
  inputLabels: Record<string, string>;
  parameterLabels: Record<string, string>;
};

export type ServiceBinding = DecisionBinding & { explains: string };

// ---- themes and life events (plan phase 8a) ----
// SKOS concept schemes, one document per language. For the app they are special kinds of
// service content: a theme only groups services; a life event is described like a service.

/** A Tabler icon name; the app may show a pictogram of its own for it. */
export type ConceptIcon = string;

export type Theme = {
  /** The theme's IRI (TOOI TOP list). */
  id: string;
  /** Short stable identifier, used in the app's routes. */
  identifier: string;
  title: string;
  icon: ConceptIcon;
  /** The EU Data Theme it falls under (the CPSV-AP `sector`). */
  sector?: string;
};

export type LifeEvent = {
  /** The life event's IRI: an EU life event, or one of this publication. */
  id: string;
  identifier: string;
  title: string;
  description?: string;
  icon?: ConceptIcon;
  /** The EU life event this one is part of (skos:broader). */
  broader?: string;
  /** Highlighted on the dashboard. */
  featured?: boolean;
  /** A page with more about it (for the Dutch ones: rijksoverheid.nl's checklist). */
  page?: string;
};

type ConceptScheme<T> = {
  language: string;
  reviewStatus: ReviewStatus;
  title: string;
  /** Where the list comes from. */
  source: string | string[];
  concepts: T[];
};

export type ThemeScheme = ConceptScheme<Theme>;
export type LifeEventScheme = ConceptScheme<LifeEvent>;
