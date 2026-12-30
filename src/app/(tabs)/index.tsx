import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { featuredLifeEvents, servicesOfTheme } from '@/domain/content/catalogue';
import { conceptIcon, illustrationOf, useCatalogue } from '@/features/catalogue/store';
import { RegulationCard } from '@/features/regulations/RegulationCard';
import { useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { useProfile } from '@/infra/profile';
import { Button, Carousel, Gutter, Notice, LifeEventCard, MenuItem, NewsCard, Screen, SearchField, SectionHeader, Text, tokens } from '@/ui';

function greetingKey(hour: number) {
  if (hour < 6) return 'dashboard.greetingNight';
  if (hour < 12) return 'dashboard.greetingMorning';
  if (hour < 18) return 'dashboard.greetingAfternoon';
  return 'dashboard.greetingEvening';
}

export default function Dashboard() {
  const { t, tObj, language } = useT();
  const { name } = useProfile();
  const data = useMyData();
  const empty = Object.keys(data.fields).length === 0 && data.incomeSources.length === 0;
  const openAssistant = () => router.push('/assistant');
  const regulations = useRegulations(language);
  const catalogue = useCatalogue(language).data;
  // Themes with services in the app first; the rest keep the list's order.
  const themes = catalogue ? [...catalogue.themes].sort((a, b) => Number(servicesOfTheme(catalogue.services, b).length > 0) - Number(servicesOfTheme(catalogue.services, a).length > 0)) : [];
  const featured = catalogue ? featuredLifeEvents(catalogue.lifeEvents) : [];

  return (
    <Screen title={t('dashboard.title')} helpBubble>
      <Gutter>
        {/* Leaves room on the right for the "Hulp nodig?" bubble under the header. */}
        <Text variant="h1" style={{ paddingRight: 120 }}>
          {name ? t('dashboard.greetingWithName', { greeting: t(greetingKey(new Date().getHours())), name }) : t(greetingKey(new Date().getHours()))}
        </Text>
        <SearchField
          placeholder={t('dashboard.search')}
          onSubmitEditing={(e) => router.push({ pathname: '/assistant', params: { q: e.nativeEvent.text } })}
        />
      </Gutter>

      {empty && (
        <Gutter gap={8}>
          <Notice icon="id">
            {t('mydata.fillTitle')}. {t('mydata.fillBody')}
          </Notice>
          <Button label={t('mydata.fillAction')} appearance="secondary" onPress={() => router.push('/mydata')} />
        </Gutter>
      )}

      {/* The first run is still going, or failed: say so rather than leave the place empty. */}
      {!empty && regulations.items.length === 0 && regulations.status !== 'ready' && (
        <Gutter gap={12}>
          <SectionHeader title={t('regulations.title')} linkLabel={t('common.viewPage')} onLink={() => router.push('/regelingen')} />
          {regulations.status === 'error' ? (
            <Notice icon="alert-triangle">{t('regulations.statusUnavailable')}</Notice>
          ) : (
            <View style={{ gap: 8 }}>
              <ActivityIndicator color={tokens.role.action} />
              <Text variant="body" center>
                {t('regulations.checking')}
              </Text>
            </View>
          )}
        </Gutter>
      )}

      {!empty && regulations.items.length > 0 && (
        <Gutter gap={12}>
          <SectionHeader title={t('regulations.title')} linkLabel={t('common.viewPage')} onLink={() => router.push('/regelingen')} />
          {regulations.items.slice(0, 3).map((r) => (
            <RegulationCard key={r.service.identifier} regulation={r} />
          ))}
        </Gutter>
      )}

      <View style={{ gap: 12 }}>
        <Gutter>
          <SectionHeader title={t('dashboard.themes')} linkLabel={t('common.viewPage')} onLink={() => router.push('/themas')} />
        </Gutter>
        <Carousel gap={8}>
          {themes.map((th) => (
            <MenuItem key={th.identifier} label={th.title} {...conceptIcon(th.icon)} onPress={() => router.push(`/themas/${th.identifier}`)} />
          ))}
        </Carousel>
      </View>

      <View style={{ gap: 4 }}>
        <Gutter>
          <SectionHeader title={t('dashboard.lifeEvents')} linkLabel={t('common.viewPage')} onLink={() => router.push('/levensgebeurtenissen')} />
        </Gutter>
        <Carousel gap={16}>
          {featured.map((le) => (
            <LifeEventCard
              key={le.identifier}
              title={le.title}
              description={le.description ?? ''}
              illustration={illustrationOf(le.identifier)}
              linkLabel={t('dashboard.viewLifeEvent')}
              onPress={() => router.push(`/levensgebeurtenissen/${le.identifier}`)}
            />
          ))}
        </Carousel>
      </View>

      <Gutter>
        <NewsCard title={t('dashboard.news')} items={tObj<string[]>('demo.news')} onPress={openAssistant} />
      </Gutter>
    </Screen>
  );
}
