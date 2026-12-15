// The web version of storage.ts: the browser's local storage, under the prefix "pra.kv.".
// (SQLite's web build needs server headers that GitHub Pages cannot send.)

const PREFIX = 'pra.kv.';
const memory = new Map<string, string>();
const ls: Storage | null = typeof localStorage === 'undefined' ? null : localStorage;

const Storage = {
  getItemSync(key: string): string | null {
    return ls ? ls.getItem(PREFIX + key) : (memory.get(key) ?? null);
  },
  setItemSync(key: string, value: string): void {
    if (ls) ls.setItem(PREFIX + key, value);
    else memory.set(key, value);
  },
  removeItemSync(key: string): void {
    if (ls) ls.removeItem(PREFIX + key);
    else memory.delete(key);
  },
  getAllKeysSync(): string[] {
    if (!ls) return [...memory.keys()];
    const keys: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
    }
    return keys;
  },
  clearSync(): void {
    if (ls) for (const k of Storage.getAllKeysSync()) ls.removeItem(PREFIX + k);
    else memory.clear();
  },
};

export default Storage;
