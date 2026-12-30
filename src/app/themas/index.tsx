// Thema's: the 16 top themes of the TOP list (content/themes), each opening its services.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { servicesOfTheme } from '@/domain/content/catalogue';
import { CatalogueStatus } from '@/features/catalogue/parts';
import { conceptIcon, useCatalogue } from '@/features/catalogue/store';
import { useT } from '@/i18n';
import { Gutter, MenuItem, Notice, Screen, Text, tokens } from '@/ui';

export default function Themes() {
  const { t, language } = useT();
  const state = useCatalogue(language);
  const data = state.data;

  return (
    <Screen title={t('dashboard.themes')} back>
      <Gutter>
        <Text variant="h1">{t('dashboard.themes')}</Text>
        <Text variant="body" color={tokens.role.textSubtle}>
          {t('catalogue.themesIntro')}
        </Text>
        {data?.machineTranslated && <Notice icon="language">{t('catalogue.machineTranslated')}</Notice>}
        <CatalogueStatus state={state} />
        {data && (
          <View style={styles.grid}>
            {data.themes.map((th) => (
              <View key={th.identifier} style={styles.cell}>
                <MenuItem label={th.title} {...conceptIcon(th.icon)} onPress={() => router.push(`/themas/${th.identifier}`)} />
                {servicesOfTheme(data.services, th).length > 0 && (
                  <Text variant="small" color={tokens.role.accent} center>
                    {t('catalogue.serviceCount', { count: servicesOfTheme(data.services, th).length })}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
      </Gutter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 },
  cell: { width: '31%', alignItems: 'center', gap: 2 },
});
