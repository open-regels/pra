// The web demo's first screen (plan phase 9): what this demo is, how safe it is, how long the
// data stays, and a quick start on Bram's example profile. Then the usual onboarding.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InfoSlides } from '@/features/onboarding/InfoSlides';
import { useT } from '@/i18n';
import { profile } from '@/infra/profile';
import { Button, Notice, Text } from '@/ui';
import { layout } from '@/ui/tokens';

export default function WebDemoStart() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [intro, setIntro] = useState(false);
  if (intro) return <InfoSlides />;

  const startWithBram = () => {
    // Only an access code remains: it is the key to the browser's encrypted storage.
    profile.set({ name: 'Bram', dataChoice: 'demo' });
    router.push({ pathname: '/onboarding/pin', params: { quick: '1' } });
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.text}>
        <Text variant="h1">{t('webDemo.title')}</Text>
        <Text variant="lead">{t('webDemo.body')}</Text>
        <Text variant="h3">{t('webDemo.securityTitle')}</Text>
        <Notice icon="alert-triangle">{t('webDemo.security')}</Notice>
        <Text variant="h3">{t('webDemo.retentionTitle')}</Text>
        <Text variant="body">{t('webDemo.retention')}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={t('webDemo.startBram')} onPress={startWithBram} fullWidth />
        <Text variant="small" center>
          {t('webDemo.startBramHint')}
        </Text>
        <Button label={t('webDemo.fullOnboarding')} appearance="subtle" onPress={() => setIntro(true)} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: layout.gutter, justifyContent: 'space-between', gap: 32 },
  text: { gap: 16 },
  actions: { gap: 12, alignItems: 'center' },
});
