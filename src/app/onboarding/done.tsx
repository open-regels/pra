import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { myData } from '@/infra/mydata-store';
import { profile } from '@/infra/profile';
import { session } from '@/infra/security/session';
import { Button, Icon, Text } from '@/ui';
import { illustrations } from '@/ui/proprietary.generated';
import { layout, role } from '@/ui/tokens';

export default function Done() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const img = illustrations['man-with-laptop'];
  const finish = () => {
    // "Voorbeeldprofiel laden" in step 4: start with Bram's data.
    if (profile.get().dataChoice === 'demo') myData.loadDemo('bram');
    session.completeOnboarding();
  };
  return (
    <View style={[styles.page, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.body}>
        <Text variant="h1">{t('onboarding.doneTitle')}</Text>
        <Text variant="lead">{t('onboarding.doneBody')}</Text>
        <View style={styles.art}>
          {img ? <Image source={img} style={styles.image} resizeMode="contain" accessibilityIgnoresInvertColors /> : <Icon name="circle-check" size={96} color={role.statusGreen} />}
        </View>
      </View>
      {/* Completing onboarding flips the route guard, which opens the dashboard. */}
      <Button label={t('onboarding.doneButton')} onPress={finish} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: role.page, paddingHorizontal: layout.gutter, justifyContent: 'space-between' },
  body: { gap: 16 },
  art: { alignItems: 'center', paddingTop: 24 },
  image: { width: '100%', height: 220 },
});
