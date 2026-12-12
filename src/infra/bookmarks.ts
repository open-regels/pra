// Bookmarked regulations (2024 explanation page: the bookmark next to the reading time).
// What someone saves says something about them, so it lives in the encrypted vault.
import { useSyncExternalStore } from 'react';

import { vaultKv } from './security/vault';

const KEY = 'bookmarks.v1';
let current: string[] | null = null;
const listeners = new Set<() => void>();

const get = (): string[] => (current ??= vaultKv.get<string[]>(KEY) ?? []);

export const bookmarks = {
  get,
  toggle(id: string) {
    const list = get();
    current = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    vaultKv.set(KEY, current);
    listeners.forEach((l) => l());
  },
  /** After an erase: forget the copy in memory. */
  reset() {
    current = null;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const useBookmarked = (id: string) => useSyncExternalStore(bookmarks.subscribe, () => get().includes(id), () => false);
