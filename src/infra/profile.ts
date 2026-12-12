// The user's profile from onboarding. Personal data, so it lives in the encrypted vault.
import { useSyncExternalStore } from 'react';

import { vaultKv } from './security/vault';

export type DataChoice = 'self' | 'demo' | 'later';
export type Profile = { name: string; dataChoice: DataChoice };

const KEY = 'profile';
const EMPTY: Profile = { name: '', dataChoice: 'later' };
let cache: Profile | null = null;
const listeners = new Set<() => void>();

export const profile = {
  get(): Profile {
    if (!cache) {
      try {
        cache = vaultKv.get<Profile>(KEY) ?? EMPTY;
      } catch {
        return EMPTY; // vault not open yet (locked)
      }
    }
    return cache;
  },
  set(patch: Partial<Profile>) {
    cache = { ...profile.get(), ...patch };
    vaultKv.set(KEY, cache);
    listeners.forEach((l) => l());
  },
  reset() {
    cache = null;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useProfile(): Profile {
  return useSyncExternalStore(profile.subscribe, profile.get, profile.get);
}
