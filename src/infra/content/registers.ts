// The two ServiceRegister implementations (plan §6.1). They differ only in where a document
// lives: the published content on GitHub Pages now, CPRMV once it serves the register.

import { safeFetch } from '../http';
import { DocumentRegister, type ContentCache, type DocRef, type Fetcher, type Seed } from './document-register';

/** GitHub Pages of open-regels/pra: `content/` of main, and of acc under `acc/`. */
export const PAGES_BASE = 'https://open-regels.github.io/pra';

export type ContentChannel = 'main' | 'acc';

export const publishedContentBase = (channel: ContentChannel) => (channel === 'acc' ? `${PAGES_BASE}/acc/content` : `${PAGES_BASE}/content`);

/** Reads the JSON-LD documents of `content/` as published (a static site). */
export class PublishedContentServiceRegister extends DocumentRegister {
  constructor(
    private readonly base: string,
    cache: ContentCache,
    seed: Seed,
    fetcher: Fetcher = safeFetch,
    clock?: () => number,
  ) {
    super(fetcher, cache, seed, clock);
  }

  protected urlOf({ kind, identifier, language }: DocRef): string {
    if (kind === 'catalog') return `${this.base}/services/index.${language}.json`;
    if (kind === 'themes') return `${this.base}/themes/index.${language}.json`;
    if (kind === 'lifeEvents') return `${this.base}/life-events/index.${language}.json`;
    if (kind === 'binding') return `${this.base}/services/${identifier}/binding.json`;
    return `${this.base}/services/${identifier}/${kind}.${language}.json`;
  }
}

export const CPRMV_BASE = 'https://acc.cprmv.open-regels.nl';

/**
 * CPRMV as the register, as proposed in docs/cprmv-service-register-proposal.md. Not live:
 * CPRMV does not serve these endpoints yet. Built to the proposal so that switching is a
 * configuration change; tests pin it to the proposed paths and CPRMV's error convention.
 */
export class CprmvServiceRegister extends DocumentRegister {
  constructor(
    private readonly base: string,
    cache: ContentCache,
    seed: Seed,
    fetcher: Fetcher = safeFetch,
    clock?: () => number,
  ) {
    super(fetcher, cache, seed, clock);
  }

  protected urlOf({ kind, identifier, language }: DocRef): string {
    const id = encodeURIComponent(identifier ?? '');
    const lang = `_language=${language}&format=pra-jsonld`;
    if (kind === 'catalog') return `${this.base}/services?${lang}`;
    // Not in the proposal yet: where CPRMV would serve a publisher's themes and life events.
    if (kind === 'themes') return `${this.base}/themes?${lang}`;
    if (kind === 'lifeEvents') return `${this.base}/life-events?${lang}`;
    if (kind === 'service') return `${this.base}/services/${id}?${lang}`;
    if (kind === 'explanation') return `${this.base}/services/${id}/explanation?${lang}`;
    return `${this.base}/services/${id}/binding?format=pra-jsonld`;
  }

  /**
   * CPRMV answers errors with HTTP 200 and a body `{"error…": "…"}` (CPRMV issue #67), and a
   * language it lacks with the source language: both are checked here.
   */
  protected async read(res: Response): Promise<unknown> {
    const doc = await super.read(res);
    if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
      const errorKey = Object.keys(doc).find((k) => k.startsWith('error'));
      if (errorKey) {
        const message = String((doc as Record<string, unknown>)[errorKey]);
        if (/not found|no rules found|unknown service/i.test(message)) this.notPublished();
        throw new Error(`CPRMV: ${message}`);
      }
    }
    return doc;
  }
}
