// Shared loading for both register implementations: network first when the copy on the
// device is due for a check, then the device's copy, then the copy bundled in the build.
// Only checked documents are used and kept, so a broken publication never reaches a screen.

import {
  ContentUnavailableError,
  SOURCE_LANGUAGE,
  type LoadOptions,
  type Loaded,
  type ServiceRegister,
} from '@/domain/content/register';
import type { ExplanationDocument, LifeEventScheme, ServiceBinding, ServiceCatalog, ServiceDocument, ThemeScheme } from '@/domain/content/types';
import { checkBinding, checkCatalog, checkExplanation, checkLifeEvents, checkService, checkThemes } from '@/domain/content/validate';

/** How long a copy on the device is used before asking the publisher again. */
export const CONTENT_CHECK_INTERVAL_MS = 60 * 60 * 1000;

export type CachedDocument = { doc: unknown; language: string; etag?: string; checkedAt: number };

export interface ContentCache {
  get(key: string): CachedDocument | null;
  put(key: string, entry: CachedDocument): void;
  clear(): void;
}

export class MemoryContentCache implements ContentCache {
  private m = new Map<string, CachedDocument>();
  get(key: string) {
    return this.m.get(key) ?? null;
  }
  put(key: string, entry: CachedDocument) {
    this.m.set(key, entry);
  }
  clear() {
    this.m.clear();
  }
}

/** The documents in the build, by cache key (see seed.ts). */
export type Seed = Record<string, unknown>;

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export type DocKind = 'catalog' | 'service' | 'explanation' | 'binding' | 'themes' | 'lifeEvents';

/** A request for one document; the key is the same for every implementation. */
export type DocRef = { kind: DocKind; identifier?: string; language?: string };

export const cacheKeyOf = ({ kind, identifier, language }: DocRef): string =>
  kind === 'catalog' ? `services/index.${language}.json`
  : kind === 'themes' ? `themes/index.${language}.json`
  : kind === 'lifeEvents' ? `life-events/index.${language}.json`
  : kind === 'binding' ? `services/${identifier}/binding.json`
  : `services/${identifier}/${kind}.${language}.json`;

/** The publisher has no such document (as opposed to: could not be reached). */
class NotPublished extends Error {}

export abstract class DocumentRegister implements ServiceRegister {
  constructor(
    protected readonly fetcher: Fetcher,
    private readonly cache: ContentCache,
    private readonly seed: Seed,
    private readonly clock: () => number = Date.now,
  ) {}

  /** The URL of a document at this publisher. */
  protected abstract urlOf(ref: DocRef): string;

  /** Reads a response into the document; throws NotPublished or an error. */
  protected async read(res: Response): Promise<unknown> {
    if (res.status === 404) throw new NotPublished();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  protected notPublished(): never {
    throw new NotPublished();
  }

  catalog(language: string, opts?: LoadOptions) {
    return this.inLanguage<ServiceCatalog>({ kind: 'catalog' }, language, checkCatalog, opts);
  }
  service(identifier: string, language: string, opts?: LoadOptions) {
    return this.inLanguage<ServiceDocument>({ kind: 'service', identifier }, language, checkService, opts);
  }
  explanation(identifier: string, language: string, opts?: LoadOptions) {
    return this.inLanguage<ExplanationDocument>({ kind: 'explanation', identifier }, language, checkExplanation, opts);
  }
  binding(identifier: string, opts?: LoadOptions) {
    return this.load<ServiceBinding>({ kind: 'binding', identifier }, (d) => checkBinding(d), opts);
  }
  themes(language: string, opts?: LoadOptions) {
    return this.inLanguage<ThemeScheme>({ kind: 'themes' }, language, checkThemes, opts);
  }
  lifeEvents(language: string, opts?: LoadOptions) {
    return this.inLanguage<LifeEventScheme>({ kind: 'lifeEvents' }, language, checkLifeEvents, opts);
  }

  /** A document in the asked language, else in the source language. */
  private async inLanguage<T>(
    ref: DocRef,
    language: string,
    check: (doc: unknown, language: string) => string[],
    opts?: LoadOptions,
  ): Promise<Loaded<T>> {
    try {
      return await this.load<T>({ ...ref, language }, (d) => check(d, language), opts);
    } catch (e) {
      if (language === SOURCE_LANGUAGE) throw e;
      return this.load<T>({ ...ref, language: SOURCE_LANGUAGE }, (d) => check(d, SOURCE_LANGUAGE), opts);
    }
  }

  private async load<T>(ref: DocRef, check: (doc: unknown) => string[], opts: LoadOptions = {}): Promise<Loaded<T>> {
    const key = cacheKeyOf(ref);
    const language = ref.language ?? SOURCE_LANGUAGE;
    const cached = this.cache.get(key);
    const now = this.clock();
    const fromCache = (c: CachedDocument): Loaded<T> => ({ doc: c.doc as T, language: c.language, origin: 'cache', checkedAt: c.checkedAt });

    if (cached && !opts.refresh && now - cached.checkedAt < CONTENT_CHECK_INTERVAL_MS) return fromCache(cached);

    let problem: unknown;
    try {
      const headers: Record<string, string> = { Accept: 'application/ld+json, application/json' };
      if (cached?.etag) headers['If-None-Match'] = cached.etag;
      const res = await this.fetcher(this.urlOf(ref), { headers });
      if (res.status === 304 && cached) {
        const touched = { ...cached, checkedAt: now };
        this.cache.put(key, touched);
        return fromCache(touched);
      }
      const doc = await this.read(res);
      const problems = check(doc);
      if (problems.length > 0) throw new Error(`Refused ${key}: ${problems.slice(0, 3).join('; ')}`);
      const entry: CachedDocument = { doc, language, etag: res.headers.get('etag') ?? undefined, checkedAt: now };
      this.cache.put(key, entry);
      return { doc: doc as T, language, origin: 'network', checkedAt: now };
    } catch (e) {
      problem = e;
    }

    // Not reachable, or refused: the last good copy, then the build's own.
    if (cached) return fromCache(cached);
    if (key in this.seed && check(this.seed[key]).length === 0) return { doc: this.seed[key] as T, language, origin: 'seed' };
    if (problem instanceof NotPublished) throw new ContentUnavailableError(`Not published: ${key}`);
    throw new ContentUnavailableError(`Content unavailable: ${key} (${problem instanceof Error ? problem.message : String(problem)})`);
  }
}
