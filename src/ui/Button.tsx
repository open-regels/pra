import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { color, layout, radius, role } from './tokens';

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  /** Figma final: primary is solid navy; secondary is a navy outline; subtle is text only. */
  appearance?: 'primary' | 'secondary' | 'subtle';
  icon?: IconName;
  fullWidth?: boolean;
};

export function Button({ label, appearance = 'primary', icon, fullWidth, disabled, style, ...rest }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        appearance === 'primary' && { backgroundColor: state.pressed ? role.actionPressed : role.action },
        appearance === 'secondary' && { borderColor: role.action, backgroundColor: state.pressed ? color.gray100 : color.white },
        appearance === 'subtle' && { backgroundColor: state.pressed ? '#0000000d' : 'transparent' },
        disabled && styles.disabled,
        fullWidth && { alignSelf: 'stretch' },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      {icon && <Icon name={icon} size={24} color={appearance === 'primary' ? color.white : role.action} />}
      <Text variant="bodyBold" color={disabled ? color.gray500 : appearance === 'primary' ? color.white : role.action} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Figma final link style: navy text with letter spacing and a thin navy line set below it
 * (not the browser's underline), optionally with a leading icon ("Print stappenplan").
 */
export function TextLink({
  label,
  onPress,
  icon,
  color: c = role.action,
  accessibilityHint,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
  accessibilityHint?: string;
}) {
  return (
    <Pressable accessibilityRole="link" accessibilityHint={accessibilityHint} onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
      <View style={[styles.linkInner, { borderBottomColor: c }]}>
        {icon && <Icon name={icon} size={20} color={c} />}
        <Text variant="body" color={c} style={styles.linkText}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  children,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}>
      {children ?? (icon && <Icon name={icon} />)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: { letterSpacing: 0.5 },
  disabled: { backgroundColor: color.gray50, borderColor: color.gray200 },
  link: { alignSelf: 'flex-start', minHeight: layout.minTouch, justifyContent: 'center' },
  linkInner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, paddingBottom: 2 },
  linkText: { letterSpacing: 0.8 },
  iconButton: { minWidth: layout.minTouch, minHeight: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
});
