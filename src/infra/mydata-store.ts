// My Data in the encrypted vault, with a subscription for the screens.
import { useSyncExternalStore } from 'react';

import { demoProfile, type DemoProfileId } from '@/domain/mydata/demo-profiles';
import { emptyMyData, type MyData } from '@/domain/mydata/mydata';

import { vaultKv } from './security/vault';

const KEY = 'mydata';
let cache: MyData | null = null;
const listeners = new Set<() => void>();
const EMPTY = emptyMyData();

export const myData = {
  get(): MyData {
    if (!cache) {
      try {
        cache = vaultKv.get<MyData>(KEY) ?? emptyMyData();
      } catch {
        return EMPTY; // vault not open yet (locked)
      }
    }
    return cache;
  },
  /** Applies a pure change from src/domain/mydata and stores the result. */
  update(change: (d: MyData) => MyData) {
    const next = change(myData.get());
    if (next === cache) return;
    cache = next;
    vaultKv.set(KEY, next);
    listeners.forEach((l) => l());
  },
  loadDemo(id: DemoProfileId) {
    myData.update(() => demoProfile(id));
  },
  clear() {
    myData.update(() => emptyMyData());
  },
  /** Forget the cache (after the vault was erased). */
  reset() {
    cache = null;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useMyData(): MyData {
  return useSyncExternalStore(myData.subscribe, myData.get, myData.get);
}
