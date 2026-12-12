import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { StepProgress } from '@/ui/PinPad';
import { Text } from '@/ui';
import { layout, role } from '@/ui/tokens';

export const WIZARD_STEPS = 4;

/** One wizard step: progress, title, optional intro, content, and actions pinned at the bottom. */
export function Step({ step, title, intro, children, actions }: { step: number; title: string; intro?: string; children?: ReactNode; actions: ReactNode }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.page, { paddingTop: insets.top + 12 }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <StepProgress step={step} total={WIZARD_STEPS} label={t('onboarding.stepOf', { step, total: WIZARD_STEPS })} />
        <Text variant="h1">{title}</Text>
        {intro && <Text variant="body">{intro}</Text>}
        {children}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: insets.bottom + 12 }]}>{actions}</View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: role.page },
  content: { paddingHorizontal: layout.gutter, gap: 20, paddingBottom: 24 },
  actions: { paddingHorizontal: layout.gutter, paddingTop: 12, gap: 8 },
});
