// My Data per service, with the words in the content language: loaded from each catalogued
// service's binding (which fields) and service document (the words of declared fields).

import { useEffect, useSyncExternalStore } from 'react';

import { contentLanguage } from '@/domain/content/register';
import { serviceData, type ServiceBindingEntry, type ServiceData } from '@/domain/mydata/service-fields';
import { serviceRegister } from '@/infra/services';

type State = { language: string | null; services: ServiceData[]; status: 'idle' | 'loading' | 'ready' };

let state: State = { language: null, services: [], status: 'idle' };
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

export async function loadServiceData(appLanguage: string): Promise<void> {
  const language = contentLanguage(appLanguage);
  if (state.language === language && state.status !== 'idle') return;
  set({ ...state, language, status: 'loading' });
  const { doc: catalog } = await serviceRegister.catalog(language).catch(() => ({ doc: { services: [] } }));
  const entries = await Promise.all(
    catalog.services.map(async (s): Promise<ServiceBindingEntry | null> => {
      try {
        const { doc: binding } = await serviceRegister.binding(s.identifier);
        const doc = binding.fields?.length ? await serviceRegister.service(s.identifier, language).then((r) => r.doc).catch(() => null) : null;
        return { service: { identifier: s.identifier, title: s.title }, binding, labels: doc?.fields };
      } catch {
        return null; // Without its binding a service reads nothing.
      }
    }),
  );
  if (state.language !== language) return;
  set({ language, services: serviceData(entries.filter((e): e is ServiceBindingEntry => e !== null)), status: 'ready' });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useServiceData(appLanguage: string): State {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    void loadServiceData(appLanguage);
  }, [appLanguage]);
  return s;
}
