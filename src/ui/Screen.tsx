import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Header } from './Header';
import { layout, role } from './tokens';

/** A page: the Figma header, then scrolling content on the light page background. */
export function Screen({
  title,
  back,
  helpBubble,
  assistantFocus,
  children,
  scroll = true,
}: {
  title: string;
  back?: boolean;
  helpBubble?: boolean;
  /** The regulation the assistant should talk about when opened from this page. */
  assistantFocus?: string;
  children: ReactNode;
  scroll?: boolean;
}) {
  return (
    <View style={styles.page}>
      <Header title={title} back={back} helpBubble={helpBubble} assistantFocus={assistantFocus} />
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{children}</View>
      )}
    </View>
  );
}

/** Content inset by the page gutter. Full-bleed rows (carousels) sit outside it. */
export function Gutter({ children, gap = layout.gap }: { children: ReactNode; gap?: number }) {
  return <View style={{ paddingHorizontal: layout.gutter, gap }}>{children}</View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: role.page },
  content: { paddingTop: layout.gutter, paddingBottom: 32, gap: 28 },
});
