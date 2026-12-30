// Mijn Regelingen: every catalogued service, checked against My Data. One run is shared by
// the list, the explanation page and the result screen; it runs again when My Data or the
// language changes, or when asked.

import { useEffect, useSyncExternalStore } from 'react';

import { contentLanguage } from '@/domain/content/register';
import type { ServiceSummary } from '@/domain/content/types';
import { myDataContext } from '@/domain/model';
import type { TestResult } from '@/domain/rules/test-result';
import { myData } from '@/infra/mydata-store';
import { modelSearchEngine, serviceRegister } from '@/infra/services';

export type Regulation = { service: ServiceSummary; result: TestResult | null };

export type RegulationsState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  language: string | null;
  items: Regulation[];
};

let state: RegulationsState = { status: 'idle', language: null, items: [] };
let runId = 0;
const listeners = new Set<() => void>();

function set(next: RegulationsState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Loads the catalogue and checks each service valid today; keeps earlier results on screen while it runs. */
export async function runChecks(appLanguage: string, refresh = false): Promise<void> {
  const language = contentLanguage(appLanguage);
  const id = ++runId;
  set({ ...state, status: 'loading', language });
  try {
    const [{ doc: catalog }, engine] = await Promise.all([serviceRegister.catalog(language, { refresh }), modelSearchEngine(language, refresh)]);
    const ctx = myDataContext(myData.get());
    const results = await engine.search(ctx);
    if (id !== runId) return; // A newer run has started.
    const items = catalog.services
      .filter((s) => engine.getById(s.identifier))
      .map((service) => ({ service, result: results.find((r) => r.serviceId === service.identifier) ?? null }))
      .filter((i) => i.result !== null);
    set({ status: 'ready', language, items });
  } catch (e) {
    console.warn('The checks could not run:', e);
    if (id === runId) set({ ...state, status: 'error' });
  }
}

// My Data changed: the results are out of date. Run again if anyone has seen them.
myData.subscribe(() => {
  if (state.language) void runChecks(state.language);
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The checked regulations; starts a run on first use and when the language changes. */
export function useRegulations(appLanguage: string): RegulationsState {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const language = contentLanguage(appLanguage);
  useEffect(() => {
    if (state.language !== language || state.status === 'idle') void runChecks(appLanguage);
  }, [appLanguage, language]);
  return s;
}

export const findRegulation = (s: RegulationsState, id: string) => s.items.find((i) => i.service.identifier === id) ?? null;

/** The current run, outside React (the assistant reads it per question). */
export const regulationsState = () => state;
