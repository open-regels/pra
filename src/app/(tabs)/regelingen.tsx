import { router } from 'expo-router';

import { useT } from '@/i18n';
import { Button, EmptyState, Screen } from '@/ui';

export default function MyRegulations() {
  const { t } = useT();
  return (
    <Screen title={t('regulations.title')}>
      <EmptyState
        icon="list-check"
        title={t('regulations.emptyTitle')}
        body={t('regulations.emptyBody')}
        action={<Button label={t('common.openAssistant')} appearance="secondary" onPress={() => router.push('/assistant')} />}
      />
    </Screen>
  );
}
