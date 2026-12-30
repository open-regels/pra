import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TextLink } from './Button';
import { Icon, Pictogram } from './Icon';
import { Text } from './Text';
import { radius, role, shadow } from './tokens';

/**
 * A message from the assistant (2024 Figure 26): the assistant's face, then a white speech
 * bubble with a title, a short text and one link.
 */
export function AssistantBubble({
  title,
  children,
  linkLabel,
  onLink,
  onClose,
  closeLabel,
}: {
  title: string;
  children: ReactNode;
  linkLabel?: string;
  onLink?: () => void;
  onClose?: () => void;
  closeLabel?: string;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.face}>
        <Pictogram name="Gezicht" fallback="mood-smile" size={40} />
      </View>
      <View style={styles.bubble}>
        <View style={styles.head}>
          <Text variant="h4" style={{ flex: 1 }}>
            {title}
          </Text>
          {onClose && (
            <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={10}>
              <Icon name="x" size={24} />
            </Pressable>
          )}
        </View>
        <Text variant="body" color={role.heading}>
          {children}
        </Text>
        {linkLabel && (
          <View style={styles.link}>
            <TextLink label={linkLabel} onPress={onLink} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-end', gap: 8 },
  face: { width: 56, height: 56, borderRadius: radius.round, backgroundColor: role.surface, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  bubble: { alignSelf: 'stretch', backgroundColor: role.surface, borderRadius: radius.bubble, borderTopRightRadius: radius.sm, padding: 24, gap: 12, ...shadow.card },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  link: { alignItems: 'flex-end' },
});
