// Demo profiles: the four pa personas, loaded into My Data.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DEMO_PROFILES } from '@/domain/mydata/demo-profiles';
import { useT } from '@/i18n';
import { myData, useMyData } from '@/infra/mydata-store';
import { Button, Gutter, Icon, Screen, Text } from '@/ui';
import { radius, role } from '@/ui/tokens';

export default function DemoProfiles() {
  const { t } = useT();
  const d = useMyData();
  return (
    <Screen title={t('mydata.demoTitle')} back>
      <Gutter>
        <Text variant="h1">{t('mydata.demoTitle')}</Text>
        <Text variant="body">{t('mydata.demoIntro')}</Text>
      </Gutter>
      <Gutter>
        {DEMO_PROFILES.map((id) => {
          const active = d.demoProfile === id;
          return (
            <View key={id} style={[styles.card, active && styles.active]}>
              <Text variant="h3">{t(`mydata.demos.${id}.name`)}</Text>
              <Text variant="body">{t(`mydata.demos.${id}.body`)}</Text>
              {active ? (
                <View style={styles.activeRow}>
                  <Icon name="circle-check" color={role.accent} />
                  <Text variant="bodyBold" color={role.accent}>
                    {t('mydata.demoActive')}
                  </Text>
                </View>
              ) : (
                <Button
                  label={t('mydata.demoLoad')}
                  appearance="secondary"
                  onPress={() => {
                    myData.loadDemo(id);
                    router.back();
                  }}
                />
              )}
            </View>
          );
        })}
      </Gutter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8, padding: 16, borderRadius: radius.card, backgroundColor: role.surface, borderWidth: 2, borderColor: 'transparent' },
  active: { borderColor: role.accent },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
