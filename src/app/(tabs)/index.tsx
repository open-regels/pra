import { router } from 'expo-router';
import { View } from 'react-native';

import { RegulationCard } from '@/features/regulations/RegulationCard';
import { useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { useProfile } from '@/infra/profile';
import { Button, Carousel, Gutter, Notice, LifeEventCard, MenuItem, NewsCard, Screen, SearchField, SectionHeader, Text, type IconName } from '@/ui';

// Phase 1 placeholder content. From phase 5 themes, life events and news come from the
// service register (plan §6); the labels here are UI strings until then.
const THEMES: { key: string; pictogram: string; fallback: IconName }[] = [
  { key: 'taxes', pictogram: 'Belastingen', fallback: 'receipt-tax' },
  { key: 'income', pictogram: 'EconomieWerkInkomen', fallback: 'briefcase' },
  { key: 'housing', pictogram: 'Huis', fallback: 'home-2' },
  { key: 'family', pictogram: 'KindEnFamilie', fallback: 'heart-handshake' },
  { key: 'care', pictogram: 'SociaalZorgWelzijn', fallback: 'heart-handshake' },
  { key: 'education', pictogram: 'Onderwijs', fallback: 'school' },
  { key: 'traffic', pictogram: 'Mobiliteit', fallback: 'car' },
];

const LIFE_EVENTS = [
  { key: 'retirement', illustration: 'retirement-check' },
  { key: 'turning18', illustration: 'birthday-party' },
  { key: 'baby', illustration: 'pregnancy' },
];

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
          <SectionHeader title={t('dashboard.themes')} linkLabel={t('common.viewPage')} onLink={openAssistant} />
        </Gutter>
        <Carousel gap={8}>
          {THEMES.map((th) => (
            <MenuItem key={th.key} label={t(`demo.themes.${th.key}`)} pictogram={th.pictogram} fallback={th.fallback} onPress={openAssistant} />
          ))}
        </Carousel>
      </View>

      <View style={{ gap: 4 }}>
        <Gutter>
          <SectionHeader title={t('dashboard.lifeEvents')} linkLabel={t('common.viewPage')} onLink={openAssistant} />
        </Gutter>
        <Carousel gap={16}>
          {LIFE_EVENTS.map((le) => (
            <LifeEventCard
              key={le.key}
              title={t(`demo.lifeEvents.${le.key}.title`)}
              description={t(`demo.lifeEvents.${le.key}.description`)}
              illustration={le.illustration}
              linkLabel={t('dashboard.viewLifeEvent')}
              onPress={openAssistant}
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
