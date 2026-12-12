import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { RegulationCard } from '@/features/regulations/RegulationCard';
import { runChecks, useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { Button, EmptyState, Gutter, Screen, Text, tokens } from '@/ui';

export default function MyRegulations() {
  const { t, language } = useT();
  const data = useMyData();
  const state = useRegulations(language);
  const empty = Object.keys(data.fields).length === 0 && data.incomeSources.length === 0;

  return (
    <Screen title={t('regulations.title')}>
      <Gutter>
        <Text variant="h1">{t('regulations.title')}</Text>
        <Text variant="body" color={tokens.role.textSubtle}>
          {t('regulations.intro')}
        </Text>
      </Gutter>

      {empty && (
        <EmptyState
          icon="id"
          title={t('regulation.fillTitle')}
          body={t('regulation.fillBody')}
          action={<Button label={t('regulation.fillAction')} appearance="secondary" onPress={() => router.push('/mydata')} />}
        />
      )}

      {!empty && (
        <Gutter gap={12}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="small" color={tokens.role.textSubtle} style={{ flex: 1 }}>
              {state.status === 'loading' && state.items.length === 0 ? t('regulations.checking') : t('regulations.results', { count: state.items.length })}
            </Text>
            {state.status === 'loading' && <ActivityIndicator color={tokens.role.action} />}
          </View>
          {state.status === 'error' && state.items.length === 0 && (
            <EmptyState
              icon="alert-triangle"
              title={t('regulations.loadError')}
              body={t('regulations.statusUnavailable')}
              action={<Button label={t('regulations.retry')} appearance="secondary" onPress={() => runChecks(language, true)} />}
            />
          )}
          {state.items.map((r) => (
            <RegulationCard key={r.service.identifier} regulation={r} />
          ))}
        </Gutter>
      )}
    </Screen>
  );
}
