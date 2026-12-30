import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { layout } from './tokens';

/** A section that opens and closes under its heading (2024 explanation page, Figure 25). */
export function Disclosure({ title, children, initiallyOpen = true }: { title: string; children: ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}
      >
        <Text variant="h3" style={{ flex: 1 }}>
          {title}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={24} />
      </Pressable>
      {open && <View style={styles.body}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: layout.minTouch },
  body: { gap: 12 },
});
