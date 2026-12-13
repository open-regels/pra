// The fields services add to My Data, with their words in the content language: loaded from
// each catalogued service's binding (what) and service document (the words).

import { useEffect, useSyncExternalStore } from 'react';

import { contentLanguage } from '@/domain/content/register';
import { collectServiceFields, type FieldDeclaration, type ServiceField } from '@/domain/mydata/service-fields';
import { serviceRegister } from '@/infra/services';

type State = { language: string | null; fields: ServiceField[]; status: 'idle' | 'loading' | 'ready' };

let state: State = { language: null, fields: [], status: 'idle' };
const listeners = new Set<() => void>();

export async function loadServiceFields(appLanguage: string): Promise<void> {
  const language = contentLanguage(appLanguage);
  if (state.language === language && state.status !== 'idle') return;
  state = { ...state, language, status: 'loading' };
  listeners.forEach((l) => l());
  const { doc: catalog } = await serviceRegister.catalog(language).catch(() => ({ doc: { services: [] } }));
  const declarations = await Promise.all(
    catalog.services.map(async (s): Promise<FieldDeclaration | null> => {
      try {
        const { doc: binding } = await serviceRegister.binding(s.identifier);
        if (!binding.fields?.length) return null;
        const doc = await serviceRegister.service(s.identifier, language).then((r) => r.doc).catch(() => null);
        return { service: { identifier: s.identifier, title: s.title }, fields: binding.fields, labels: doc?.fields };
      } catch {
        return null;
      }
    }),
  );
  if (state.language !== language) return;
  state = { language, fields: collectServiceFields(declarations.filter((d): d is FieldDeclaration => d !== null)), status: 'ready' };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useServiceFields(appLanguage: string): State {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    void loadServiceFields(appLanguage);
  }, [appLanguage]);
  return s;
}
