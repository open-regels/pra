// Step 4: how the user adds data. Wallets come later (plan §2.2); for now the user
// fills in My Data, or loads Bram's example profile (phase 3), or skips.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Step } from '@/features/onboarding/Step';
import { useT } from '@/i18n';
import { profile, type DataChoice } from '@/infra/profile';
import { Button, Icon, Text, type IconName } from '@/ui';
import { radius, role } from '@/ui/tokens';

const OPTIONS: { value: DataChoice; icon: IconName; label: string; hint?: string }[] = [
  { value: 'self', icon: 'id', label: 'onboarding.dataSelf', hint: 'onboarding.dataSelfHint' },
  { value: 'demo', icon: 'user-circle', label: 'onboarding.dataDemo', hint: 'onboarding.dataDemoHint' },
  { value: 'later', icon: 'clock', label: 'onboarding.dataLater' },
];

export default function DataStep() {
  const { t } = useT();
  const [choice, setChoice] = useState<DataChoice>(profile.get().dataChoice ?? 'demo');

  const next = () => {
    profile.set({ dataChoice: choice });
    router.push('/onboarding/done');
  };

  return (
    <Step step={4} title={t('onboarding.dataTitle')} intro={t('onboarding.dataBody')} actions={<Button label={t('onboarding.next')} onPress={next} />}>
      <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
        {OPTIONS.map((o) => {
          const selected = o.value === choice;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setChoice(o.value)}
              style={[styles.option, selected && styles.selected]}
            >
              <View style={styles.icon}>
                <Icon name={o.icon} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="bodyBold" color={role.heading}>
                  {t(o.label)}
                </Text>
                {o.hint && <Text variant="small">{t(o.hint)}</Text>}
              </View>
              {selected && <Icon name="circle-check" color={role.accent} />}
            </Pressable>
          );
        })}
      </View>
    </Step>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: role.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: role.accent },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: role.iconCircle, alignItems: 'center', justifyContent: 'center' },
});
