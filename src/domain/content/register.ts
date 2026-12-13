// The ServiceRegister port (plan §6): which services exist, what they are, who to contact,
// how their outcome is explained, and how My Data binds to their decision. The app reads it
// through this interface only; today it is published as JSON-LD on GitHub Pages, later by
// CPRMV (docs/cprmv-service-register-proposal.md).

import type { ExplanationDocument, LifeEventScheme, ServiceBinding, ServiceCatalog, ServiceDocument, ThemeScheme } from './types';

export const CONTENT_LANGUAGES = ['nl', 'en', 'fr', 'el', 'es', 'de'] as const;
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number];
/** The source language: every document exists in it. */
export const SOURCE_LANGUAGE: ContentLanguage = 'nl';

/** Where a document came from: just fetched, the device's copy, or the copy in the build. */
export type Origin = 'network' | 'cache' | 'seed';

export type Loaded<T> = {
  doc: T;
  /** The language served; the source language when the asked one is not published. */
  language: string;
  origin: Origin;
  /** When the device last had it confirmed by the publisher (epoch ms); none for the seed. */
  checkedAt?: number;
};

export type LoadOptions = { refresh?: boolean };

export class ContentUnavailableError extends Error {}

export interface ServiceRegister {
  catalog(language: string, opts?: LoadOptions): Promise<Loaded<ServiceCatalog>>;
  service(identifier: string, language: string, opts?: LoadOptions): Promise<Loaded<ServiceDocument>>;
  explanation(identifier: string, language: string, opts?: LoadOptions): Promise<Loaded<ExplanationDocument>>;
  binding(identifier: string, opts?: LoadOptions): Promise<Loaded<ServiceBinding>>;
  /** The themes services are grouped by (plan phase 8a). */
  themes(language: string, opts?: LoadOptions): Promise<Loaded<ThemeScheme>>;
  /** The life events, EU ones with the publisher's own under them. */
  lifeEvents(language: string, opts?: LoadOptions): Promise<Loaded<LifeEventScheme>>;
}

/** The language to ask for: the app's, if content is published in it. */
export const contentLanguage = (appLanguage: string): ContentLanguage =>
  (CONTENT_LANGUAGES as readonly string[]).includes(appLanguage) ? (appLanguage as ContentLanguage) : SOURCE_LANGUAGE;
