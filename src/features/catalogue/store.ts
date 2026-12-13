// Themes, life events and the service catalogue, as the screens use them (plan phase 8a).
// Loaded once per content language from the register (network, device copy or the build's
// seed) and shared by the dashboard and the theme and life-event pages.

import { useEffect, useSyncExternalStore } from 'react';

import { contentLanguage } from '@/domain/content/register';
import type { LifeEvent, ServiceSummary, Theme } from '@/domain/content/types';
import { serviceRegister } from '@/infra/services';
import type { IconName } from '@/ui';
import { tablerIcons } from '@/ui/icons.generated';

export type Catalogue = {
  themes: Theme[];
  lifeEvents: LifeEvent[];
  services: ServiceSummary[];
  /** The theme and life-event names are machine translations (all but Dutch). */
  machineTranslated: boolean;
};

export type CatalogueState = { status: 'idle' | 'loading' | 'ready' | 'error'; language: string | null; data: Catalogue | null };

let state: CatalogueState = { status: 'idle', language: null, data: null };
const listeners = new Set<() => void>();
const set = (next: CatalogueState) => {
  state = next;
  listeners.forEach((l) => l());
};

export async function loadCatalogue(appLanguage: string, refresh = false): Promise<void> {
  const language = contentLanguage(appLanguage);
  if (!refresh && state.language === language && (state.status === 'ready' || state.status === 'loading')) return;
  set({ ...state, status: 'loading', language });
  try {
    const [themes, lifeEvents, catalog] = await Promise.all([
      serviceRegister.themes(language, { refresh }),
      serviceRegister.lifeEvents(language, { refresh }),
      serviceRegister.catalog(language, { refresh }),
    ]);
    if (state.language !== language) return; // The language changed meanwhile.
    set({ status: 'ready', language, data: {
        themes: themes.doc.concepts,
        lifeEvents: lifeEvents.doc.concepts,
        services: catalog.doc.services,
        machineTranslated: themes.doc.reviewStatus === 'machine-translated' || lifeEvents.doc.reviewStatus === 'machine-translated',
      },
    });
  } catch {
    if (state.language === language) set({ ...state, status: 'error' });
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The catalogue in the app's language; starts loading it when needed. */
export function useCatalogue(appLanguage: string): CatalogueState {
  const s = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    void loadCatalogue(appLanguage);
  }, [appLanguage]);
  return s;
}

// The 2024 design's pictograms, for the content's Tabler icon names where one exists.
const PICTOGRAMS: Record<string, string> = {
  'receipt-tax': 'Belastingen',
  briefcase: 'EconomieWerkInkomen',
  'home-2': 'Huis',
  'heart-handshake': 'Toeslag',
  stethoscope: 'SociaalZorgWelzijn',
  school: 'Onderwijs',
  car: 'Mobiliteit',
  coins: 'Inkomen',
  id: 'Paspoort',
  'map-2': 'Locatie',
  'home-move': 'Verhuizen',
  'baby-carriage': 'KindEnFamilie',
};

/** A content icon as the app can draw it: the pictogram if there is one, else the icon. */
export function conceptIcon(icon: string | undefined): { pictogram: string; fallback: IconName } {
  const fallback = icon && icon in tablerIcons ? (icon as IconName) : 'circle';
  return { pictogram: (icon && PICTOGRAMS[icon]) ?? '', fallback };
}

// The 2024 design's illustrations for the highlighted life events.
const ILLUSTRATIONS: Record<string, string> = {
  'met-pensioen': 'retirement-check',
  '18-jaar-worden': 'birthday-party',
  'kind-krijgen': 'pregnancy',
};
export const illustrationOf = (identifier: string) => ILLUSTRATIONS[identifier];
