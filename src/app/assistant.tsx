import { router } from 'expo-router';

import { useT } from '@/i18n';
import { Button, EmptyState, Screen } from '@/ui';

// Placeholder until phase 7 (plan §7): every "ask the assistant" entry point already leads here.
export default function Assistant() {
  const { t } = useT();
  return (
    <Screen title={t('common.assistant')} back>
      <EmptyState
        icon="message-circle"
        title={t('common.assistant')}
        body={t('common.comingSoon')}
        action={<Button label={t('common.back')} appearance="secondary" onPress={() => router.back()} />}
      />
    </Screen>
  );
}
