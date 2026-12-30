// A life event: what it is, where it belongs, what falls under it, and its services. Later it
// can have a questionnaire of its own, like a service (plan phase 8a).
import { router, useLocalSearchParams } from 'expo-router';
import { Image, View } from 'react-native';

import { broaderOf, EU_LIFE_EVENTS, findByIdentifier, narrowerOf, servicesOfLifeEvent } from '@/domain/content/catalogue';
import { CatalogueStatus, ServiceList } from '@/features/catalogue/parts';
import { illustrationOf, useCatalogue } from '@/features/catalogue/store';
import { openHref } from '@/features/regulations/parts';
import { useT } from '@/i18n';
import { EmptyState, Gutter, ListGroup, ListRow, Notice, Screen, Text, TextLink, tokens } from '@/ui';
import { illustrations } from '@/ui/proprietary.generated';

export default function LifeEventPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useT();
  const state = useCatalogue(language);
  const data = state.data;
  const event = data ? findByIdentifier(data.lifeEvents, id) : undefined;

  if (!data || !event) {
    return (
      <Screen title={t('dashboard.lifeEvents')} back>
        <Gutter>{data ? <EmptyState icon="alert-triangle" title={t('catalogue.notFound')} body="" /> : <CatalogueStatus state={state} />}</Gutter>
      </Screen>
    );
  }
  const broader = broaderOf(data.lifeEvents, event);
  const narrower = narrowerOf(data.lifeEvents, event);
  const illustration = illustrationOf(event.identifier);
  const img = illustration ? illustrations[illustration] : undefined;

  return (
    <Screen title={event.title} back>
      {img && <Image source={img} style={{ width: '100%', height: 180 }} resizeMode="cover" accessibilityIgnoresInvertColors />}
      <Gutter>
        <View style={{ gap: 4 }}>
          {broader && (
            <TextLink label={t('catalogue.partOf', { title: broader.title })} onPress={() => router.push(`/levensgebeurtenissen/${broader.identifier}`)} />
          )}
          <Text variant="h1">{event.title}</Text>
        </View>
        {event.description && <Text variant="body">{event.description}</Text>}
        {data.machineTranslated && <Notice icon="language">{t('catalogue.machineTranslated')}</Notice>}

        {narrower.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text variant="h3">{t('catalogue.narrower')}</Text>
            <ListGroup>
              {narrower.map((n, i) => (
                <ListRow key={n.identifier} label={n.title} onPress={() => router.push(`/levensgebeurtenissen/${n.identifier}`)} last={i === narrower.length - 1} />
              ))}
            </ListGroup>
          </View>
        )}

        <Text variant="h3">{t('catalogue.services')}</Text>
        <ServiceList services={servicesOfLifeEvent(data.services, data.lifeEvents, event)} />

        {event.page && <TextLink label={t('catalogue.readMore')} icon="external-link" onPress={() => openHref(event.page!)} />}
        {event.id.startsWith(EU_LIFE_EVENTS) && (
          <Text variant="small" color={tokens.role.textSubtle}>
            {t('catalogue.euSource')}
          </Text>
        )}
      </Gutter>
    </Screen>
  );
}
