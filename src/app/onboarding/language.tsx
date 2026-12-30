import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Step } from '@/features/onboarding/Step';
import i18n, { LANGUAGES, useT, type Language } from '@/i18n';
import { prefs } from '@/infra/prefs';
import { Button, Icon, Text } from '@/ui';
import { radius, role } from '@/ui/tokens';

export default function LanguageStep() {
  const { t, language } = useT();
  const choose = (l: Language) => prefs.set({ language: l });

  return (
    <Step step={1} title={t('onboarding.languageTitle')} actions={<Button label={t('onboarding.next')} onPress={() => router.push('/onboarding/profile')} />}>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {LANGUAGES.map((l) => {
          const selected = l === language;
          return (
            <Pressable
              key={l}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => choose(l)}
              style={[styles.row, selected && styles.selected]}
            >
              <Text variant="bodyBold" color={role.heading} style={{ flex: 1 }}>
                {i18n.getResource(l, 'translation', 'language.name') as string}
              </Text>
              {selected && <Icon name="check" color={role.accent} />}
            </Pressable>
          );
        })}
      </View>
    </Step>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: radius.card,
    backgroundColor: role.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: role.accent },
});
