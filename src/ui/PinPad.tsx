import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { color, role } from './tokens';

/**
 * Access-code entry: one dot per digit and a phone-style keypad. The bottom-left key is
 * an optional extra action (Face ID / fingerprint on the lock screen).
 */
export function PinPad({
  length,
  value,
  onChange,
  disabled,
  extraKey,
}: {
  length: number;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  extraKey?: { icon: IconName; label: string; onPress: () => void };
}) {
  const { t } = useT();
  const press = (d: string) => !disabled && value.length < length && onChange(value + d);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <View style={styles.wrap}>
      <View style={styles.dots} accessible accessibilityLabel={`${value.length} / ${length}`}>
        {Array.from({ length }, (_, i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotOn]} />
        ))}
      </View>
      <View style={styles.grid}>
        {keys.map((d) => (
          <Key key={d} label={d} a11y={t('lock.digit', { d })} onPress={() => press(d)} disabled={disabled} />
        ))}
        {extraKey ? (
          <Key icon={extraKey.icon} a11y={extraKey.label} onPress={extraKey.onPress} />
        ) : (
          <View style={styles.key} />
        )}
        <Key label="0" a11y={t('lock.digit', { d: '0' })} onPress={() => press('0')} disabled={disabled} />
        <Key icon="chevron-left" a11y={t('lock.delete')} onPress={() => onChange(value.slice(0, -1))} disabled={disabled || !value} />
      </View>
    </View>
  );
}

function Key({ label, icon, a11y, onPress, disabled }: { label?: string; icon?: IconName; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="keyboardkey"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.key, label ? styles.digitKey : null, pressed && styles.pressed, disabled && { opacity: 0.4 }]}
    >
      {label ? <Text variant="h2">{label}</Text> : icon ? <Icon name={icon} size={28} /> : null}
    </Pressable>
  );
}

/** "Stap 2 van 4" with a bar, for the onboarding wizard. */
export function StepProgress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <View style={{ gap: 8 }} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: step }}>
      <View style={styles.bar}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.segment, i < step && { backgroundColor: role.accent }]} />
        ))}
      </View>
      <Text variant="small" color={role.textSubtle}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 32 },
  dots: { flexDirection: 'row', gap: 16 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: role.heading },
  dotOn: { backgroundColor: role.heading },
  grid: { width: 288, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  key: { width: 80, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 32 },
  digitKey: { backgroundColor: color.white },
  pressed: { backgroundColor: role.accentSoft },
  bar: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.primary100 },
});
