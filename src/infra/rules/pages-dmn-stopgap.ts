// ⚠ STOPGAP for the web demo only (plan phase 9). NOT how the app gets its rules.
//
// The app gets every DMN through the CPRMV API (cprmv-rule-source.ts). In a browser that only
// works once CPRMV allows browser requests (Access-Control-Allow-Origin), which is planned
// for the CPRMV work. Until then, the Pages workflow publishes a copy of each DMN the content
// binds next to the web demo (scripts/web-demo-rules.mjs), and the web build reads that copy
// when CPRMV cannot be reached. The phone apps never use this. Remove it, the script and its
// workflow step once CPRMV answers browser requests.
import { RulesUnavailableError, type LoadedRules, type RuleRequest, type RuleSource } from '@/domain/rules/ports';

import { safeFetch } from '../http';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** What scripts/web-demo-rules.mjs publishes per decision key. */
export type StopgapDmn = { decisionKey: string; version: number; xml: string; fetchedAt: string };

export class PagesDmnStopgap implements RuleSource {
  constructor(
    private readonly inner: RuleSource,
    /** Where the copies are published, e.g. https://open-regels.github.io/pra/demo/stopgap-rules */
    private readonly base: string,
    private readonly fetchFn: Fetch = (url, init) => safeFetch(String(url), init),
  ) {}

  async load(req: RuleRequest, opts?: { forceCheck?: boolean }): Promise<LoadedRules> {
    try {
      return await this.inner.load(req, opts);
    } catch (e) {
      if (!(e instanceof RulesUnavailableError)) throw e;
      try {
        const r = await this.fetchFn(`${this.base}/${encodeURIComponent(req.decisionKey)}.json`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const copy = (await r.json()) as StopgapDmn;
        if (req.version !== undefined && copy.version !== req.version) throw new Error(`the copy is version ${copy.version}`);
        const now = new Date().toISOString();
        return {
          decisionKey: req.decisionKey,
          version: copy.version,
          xml: copy.xml,
          publicationId: `stopgap:${req.decisionKey}@${copy.version}`,
          origin: 'network',
          fetchedAt: copy.fetchedAt,
          checkedAt: now,
        };
      } catch (stopgapError) {
        throw new RulesUnavailableError(req.decisionKey, `${String(e.cause)}; the web demo's copy failed too: ${String(stopgapError)}`);
      }
    }
  }
}
