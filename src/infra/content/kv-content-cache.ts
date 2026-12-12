// The content cache on the device. Service content is public, so it is kept in the plain
// kv-store, like the rules: it can be shown before the app is unlocked.
import Storage from 'expo-sqlite/kv-store';

import type { CachedDocument, ContentCache } from './document-register';

const PREFIX = 'pra.content.v1.';

export class KvContentCache implements ContentCache {
  get(key: string): CachedDocument | null {
    const raw = Storage.getItemSync(PREFIX + key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as CachedDocument;
    } catch {
      return null;
    }
  }

  put(key: string, entry: CachedDocument): void {
    Storage.setItemSync(PREFIX + key, JSON.stringify(entry));
  }

  clear(): void {
    for (const k of Storage.getAllKeysSync()) if (k.startsWith(PREFIX)) Storage.removeItemSync(k);
  }
}
