// A theme: its pictogram and name, and the services it groups.
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { findByIdentifier, servicesOfTheme } from '@/domain/content/catalogue';
import { CatalogueStatus, ServiceList } from '@/features/catalogue/parts';
import { conceptIcon, useCatalogue } from '@/features/catalogue/store';
import { useT } from '@/i18n';
import { EmptyState, Gutter, Notice, Pictogram, Screen, Text, tokens } from '@/ui';

export default function ThemePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useT();
  const state = useCatalogue(language);
  const theme = state.data ? findByIdentifier(state.data.themes, id) : undefined;

  if (!state.data || !theme) {
    return (
      <Screen title={t('dashboard.themes')} back>
        <Gutter>{state.data ? <EmptyState icon="alert-triangle" title={t('catalogue.notFound')} body="" /> : <CatalogueStatus state={state} />}</Gutter>
      </Screen>
    );
  }
  const icon = conceptIcon(theme.icon);
  return (
    <Screen title={theme.title} back>
      <Gutter>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: tokens.role.iconCircle, alignItems: 'center', justifyContent: 'center' }}>
            <Pictogram name={icon.pictogram} fallback={icon.fallback} size={40} />
          </View>
          <Text variant="h1" style={{ flex: 1 }}>
            {theme.title}
          </Text>
        </View>
        {state.data.machineTranslated && <Notice icon="language">{t('catalogue.machineTranslated')}</Notice>}
        <Text variant="h3">{t('catalogue.services')}</Text>
        <ServiceList services={servicesOfTheme(state.data.services, theme)} />
      </Gutter>
    </Screen>
  );
}
