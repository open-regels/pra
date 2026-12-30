import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { layout, radius, role } from './tokens';

/** A white group of rows, as used on the settings screens. */
export function ListGroup({ children }: { children: ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

export function ListRow({
  label,
  value,
  icon,
  onPress,
  last,
}: {
  label: string;
  value?: string;
  icon?: IconName;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && { backgroundColor: role.iconCircle }]}
    >
      {icon && (
        <View style={styles.iconCircle}>
          <Icon name={icon} size={20} />
        </View>
      )}
      <Text variant="bodyBold" color={role.heading} style={{ flex: 1 }}>
        {label}
      </Text>
      {value && <Text variant="small" color={role.textSubtle}>{value}</Text>}
      {onPress && <Icon name="chevron-right" size={20} color={role.textSubtle} />}
    </Pressable>
  );
}

/** Attention note (2024 InformationAlert): peach background, icon, text. */
export function Notice({ children, icon = 'info-circle' }: { children: ReactNode; icon?: IconName }) {
  return (
    <View style={styles.notice} accessibilityRole="text">
      <Icon name={icon} size={24} />
      <Text variant="small" color={role.heading} style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

/** An empty screen is an invitation to act: what will appear here, and how to get it. */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={32} color={role.accent} />
      </View>
      <Text variant="h3" center>
        {title}
      </Text>
      <Text variant="body" center>
        {body}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: role.surface, borderRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10 },
  divider: { borderBottomWidth: 1, borderBottomColor: role.border },
  iconCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: role.iconCircle, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: 12, backgroundColor: role.newsCard, borderRadius: radius.contentArea, padding: 12, alignItems: 'flex-start' },
  empty: { alignItems: 'center', gap: 12, paddingHorizontal: layout.gutter, paddingTop: 24 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: role.iconCircle, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
