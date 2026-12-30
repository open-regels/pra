// Parts shared by the theme and life-event pages.

import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import type { ServiceSummary } from '@/domain/content/types';
import { RegulationCard } from '@/features/regulations/RegulationCard';
import { findRegulation, useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { Button, EmptyState, ListGroup, ListRow, Text, tokens } from '@/ui';

import { loadCatalogue, type CatalogueState } from './store';

/**
 * The services of a theme or life event. A service the check has a result for shows as its
 * regulation card; the others link to their page.
 */
export function ServiceList({ services }: { services: ServiceSummary[] }) {
  const { t, language } = useT();
  const regulations = useRegulations(language);
  const data = useMyData();
  const hasData = Object.keys(data.fields).length > 0 || data.incomeSources.length > 0;

  if (services.length === 0) {
    return (
      <Text variant="body" color={tokens.role.textSubtle}>
        {t('catalogue.noServices')}
      </Text>
    );
  }
  const checked = hasData ? services.flatMap((s) => findRegulation(regulations, s.identifier) ?? []) : [];
  const unchecked = services.filter((s) => !checked.some((r) => r.service.identifier === s.identifier));
  return (
    <View style={{ gap: 12 }}>
      {checked.map((r) => (
        <RegulationCard key={r.service.identifier} regulation={r} />
      ))}
      {unchecked.length > 0 && (
        <ListGroup>
          {unchecked.map((s, i) => (
            <ListRow key={s.identifier} label={s.title} value={s.competentAuthority.name} onPress={() => router.push(`/regeling/${s.identifier}`)} last={i === unchecked.length - 1} />
          ))}
        </ListGroup>
      )}
    </View>
  );
}

/** Loading, or why the catalogue is not there; null once it is. */
export function CatalogueStatus({ state }: { state: CatalogueState }) {
  const { t, language } = useT();
  if (state.data) return null;
  if (state.status === 'error')
    return (
      <EmptyState
        icon="alert-triangle"
        title={t('catalogue.loadError')}
        body={t('regulations.statusUnavailable')}
        action={<Button label={t('regulations.retry')} appearance="secondary" onPress={() => loadCatalogue(language, true)} />}
      />
    );
  return <ActivityIndicator color={tokens.role.action} />;
}
