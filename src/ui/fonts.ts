import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fonts, hasProprietaryAssets } from './proprietary.generated';

/** Loads the Rijksoverheid Sans faces when they are available locally (docs/assets.md). */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(fonts);
  return loaded || !!error || !hasProprietaryAssets;
}

// Rijksoverheid Sans has no Greek glyphs, so Greek uses the system font throughout
// rather than mixing two typefaces within a sentence (plan §11, D2).
const SCRIPTS_WITHOUT_RO_SANS = new Set(['el']);

export function useFontFamilies(): { regular: TextStyle; bold: TextStyle } {
  const { i18n } = useTranslation();
  if (!hasProprietaryAssets || SCRIPTS_WITHOUT_RO_SANS.has(i18n.language)) {
    return { regular: { fontWeight: '400' }, bold: { fontWeight: '700' } };
  }
  return {
    regular: { fontFamily: 'RijksoverheidSansText-Regular' },
    bold: { fontFamily: 'RijksoverheidSansText-Bold' },
  };
}
