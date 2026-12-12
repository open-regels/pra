// RuleSource over CPRMV (plan §5): the DMN is fetched when first needed, cached with its
// Operaton version, and re-checked at most once per CHECK_INTERVAL. Offline, the cache is
// used however old it is; without a cache the rules are unavailable.
import { RulesUnavailableError, type LoadedRules, type RuleRequest, type RuleSource } from '@/domain/rules/ports';

import type { CprmvClient } from './cprmv-client';
import type { OperatonKeyResolver } from './operaton-key-resolver';

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type CachedRules = Omit<LoadedRules, 'origin'>;

export interface RuleCache {
  get(cacheKey: string): CachedRules | null;
  put(cacheKey: string, entry: CachedRules): void;
  clear(): void;
}

export class MemoryRuleCache implements RuleCache {
  private m = new Map<string, CachedRules>();
  get = (k: string) => this.m.get(k) ?? null;
  put = (k: string, e: CachedRules) => void this.m.set(k, e);
  clear = () => this.m.clear();
}

const cacheKeyOf = (req: RuleRequest) => (req.version ? `${req.decisionKey}@${req.version}` : `${req.decisionKey}@latest`);

export class CprmvRuleSource implements RuleSource {
  constructor(
    private readonly resolver: Pick<OperatonKeyResolver, 'resolve'>,
    private readonly client: Pick<CprmvClient, 'getRawDmn'>,
    private readonly cache: RuleCache,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async load(req: RuleRequest, opts: { forceCheck?: boolean } = {}): Promise<LoadedRules> {
    const key = cacheKeyOf(req);
    const cached = this.cache.get(key);
    const now = this.clock();
    if (cached && !opts.forceCheck && now.getTime() - Date.parse(cached.checkedAt) < CHECK_INTERVAL_MS) {
      return { ...cached, origin: 'cache' };
    }

    try {
      const resolved = await this.resolver.resolve(req.decisionKey, req.version);
      if (cached && cached.version === resolved.version) {
        const touched = { ...cached, checkedAt: now.toISOString() };
        this.cache.put(key, touched);
        return { ...touched, origin: 'cache' };
      }
      const xml = await this.client.getRawDmn(resolved.cprmvId);
      const entry: CachedRules = {
        decisionKey: req.decisionKey,
        version: resolved.version,
        xml,
        publicationId: resolved.cprmvId,
        fetchedAt: now.toISOString(),
        checkedAt: now.toISOString(),
      };
      this.cache.put(key, entry);
      return { ...entry, origin: 'network' };
    } catch (e) {
      if (cached) return { ...cached, origin: 'cache' };
      throw new RulesUnavailableError(req.decisionKey, e);
    }
  }
}
