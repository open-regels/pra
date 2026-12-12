// The rule cache on the device. DMN documents are public, so they are kept in the plain
// kv-store, not in the encrypted vault: the rules can load before the app is unlocked.
import Storage from 'expo-sqlite/kv-store';

import type { CachedRules, RuleCache } from './cprmv-rule-source';

const PREFIX = 'pra.rules.v1.';

export class KvRuleCache implements RuleCache {
  get(cacheKey: string): CachedRules | null {
    const raw = Storage.getItemSync(PREFIX + cacheKey);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as CachedRules;
    } catch {
      return null;
    }
  }

  put(cacheKey: string, entry: CachedRules): void {
    Storage.setItemSync(PREFIX + cacheKey, JSON.stringify(entry));
  }

  clear(): void {
    for (const k of Storage.getAllKeysSync()) if (k.startsWith(PREFIX)) Storage.removeItemSync(k);
  }
}
