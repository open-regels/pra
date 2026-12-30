import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import { prefs, usePrefs } from '@/infra/prefs';

import de from './locales/de';
import el from './locales/el';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import nl from './locales/nl';

/** The first six languages; the other EU languages follow later (plan §2.2). */
export const LANGUAGES = ['nl', 'en', 'fr', 'el', 'es', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Languages whose UI text has been reviewed by a native speaker. */
export const REVIEWED: readonly Language[] = ['nl'];

const resources = { nl, en, fr, el, es, de };

export function resolveLanguage(preferred: string | null): Language {
  const candidates = [preferred, ...getLocales().map((l) => l.languageCode)];
  return (candidates.find((c) => c && (LANGUAGES as readonly string[]).includes(c)) as Language) ?? 'nl';
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: Object.fromEntries(Object.entries(resources).map(([k, v]) => [k, { translation: v }])),
  lng: resolveLanguage(prefs.get().language),
  // Dutch is authoritative: a missing key falls back to the Dutch text.
  fallbackLng: 'nl',
  interpolation: { escapeValue: false },
  returnObjects: true,
});

prefs.subscribe(() => {
  const lng = resolveLanguage(prefs.get().language);
  if (lng !== i18n.language) i18n.changeLanguage(lng);
});

/**
 * `t` with the user's form of address applied: keys with a `_formal` variant use it
 * when the user chose "u" (or vous, Sie, usted, εσείς).
 */
export function useT() {
  const { t, i18n: inst } = useTranslation();
  const { formOfAddress } = usePrefs();
  const context = formOfAddress === 'formal' ? 'formal' : undefined;
  const tt = (key: string, options?: Record<string, unknown>) =>
    t(key, { context, ...options }) as string;
  /** `t` in another language, with the same form of address (the assistant's evaluation). */
  const tFor = (lng: string) => {
    const fixed = inst.getFixedT(lng);
    return (key: string, options?: Record<string, unknown>) => fixed(key, { context, ...options }) as string;
  };
  return { t: tt, tFor, tObj: <T,>(key: string) => t(key, { returnObjects: true }) as T, language: inst.language as Language };
}

export default i18n;
