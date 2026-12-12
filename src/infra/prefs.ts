// Non-sensitive app preferences (language, form of address), kept between launches.
// Personal data never goes here: it goes to the encrypted store (phase 2).
import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

export type FormOfAddress = 'informal' | 'formal';

export type Prefs = {
  language: string | null; // null: follow the device
  formOfAddress: FormOfAddress;
};

const KEY = 'pra.prefs.v1';
const DEFAULTS: Prefs = { language: null, formOfAddress: 'informal' };

function load(): Prefs {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current: Prefs = load();
const listeners = new Set<() => void>();

export const prefs = {
  get: (): Prefs => current,
  set(patch: Partial<Prefs>) {
    current = { ...current, ...patch };
    Storage.setItemSync(KEY, JSON.stringify(current));
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function usePrefs(): Prefs {
  return useSyncExternalStore(prefs.subscribe, prefs.get, prefs.get);
}
