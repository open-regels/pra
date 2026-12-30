// Levensgebeurtenissen: the 13 EU life events with the Dutch ones under them, then the Dutch
// ones that fall under none (content/life-events).
import { router } from 'expo-router';
import { View } from 'react-native';

import { groupLifeEvents } from '@/domain/content/catalogue';
import type { LifeEvent } from '@/domain/content/types';
import { CatalogueStatus } from '@/features/catalogue/parts';
import { conceptIcon, useCatalogue } from '@/features/catalogue/store';
import { useT } from '@/i18n';
import { Gutter, ListGroup, ListRow, Notice, Screen, Text, tokens } from '@/ui';

const open = (e: LifeEvent) => router.push(`/levensgebeurtenissen/${e.identifier}`);

export default function LifeEvents() {
  const { t, language } = useT();
  const state = useCatalogue(language);
  const data = state.data;
  const { groups, others } = data ? groupLifeEvents(data.lifeEvents) : { groups: [], others: [] };

  return (
    <Screen title={t('dashboard.lifeEvents')} back>
      <Gutter>
        <Text variant="h1">{t('dashboard.lifeEvents')}</Text>
        <Text variant="body" color={tokens.role.textSubtle}>
          {t('catalogue.lifeEventsIntro')}
        </Text>
        {data?.machineTranslated && <Notice icon="language">{t('catalogue.machineTranslated')}</Notice>}
        <CatalogueStatus state={state} />
        {groups.map(({ event, narrower }) => (
          <ListGroup key={event.identifier}>
            <ListRow label={event.title} icon={conceptIcon(event.icon).fallback} onPress={() => open(event)} last={narrower.length === 0} />
            {narrower.map((n, i) => (
              <View key={n.identifier} style={{ paddingLeft: 52 }}>
                <ListRow label={n.title} onPress={() => open(n)} last={i === narrower.length - 1} />
              </View>
            ))}
          </ListGroup>
        ))}
        {others.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text variant="h3">{t('catalogue.others')}</Text>
            <Text variant="small" color={tokens.role.textSubtle}>
              {t('catalogue.othersIntro')}
            </Text>
            <ListGroup>
              {others.map((e, i) => (
                <ListRow key={e.identifier} label={e.title} onPress={() => open(e)} last={i === others.length - 1} />
              ))}
            </ListGroup>
          </View>
        )}
      </Gutter>
    </Screen>
  );
}
