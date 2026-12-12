import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';

import { Icon, Pictogram } from './Icon';
import { Text } from './Text';
import { color, layout, role } from './tokens';

/**
 * App header from the July 2024 Figma frames: "< terug" on the left (when there is
 * somewhere to go back to), a small centred title, and the assistant's face on the right.
 * On the dashboard the face carries a "Hulp nodig?" bubble.
 */
export function Header({ title, back, helpBubble, assistantFocus }: { title: string; back?: boolean; helpBubble?: boolean; assistantFocus?: string }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  // On a regulation's pages the assistant talks about that regulation.
  const openAssistant = () => router.push(assistantFocus ? { pathname: '/assistant', params: { focus: assistantFocus } } : '/assistant');

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <View style={styles.side}>
          {back && (
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} hitSlop={10} style={styles.back}>
              <Icon name="chevron-left" size={20} />
              <Text variant="label" style={styles.backText}>
                {t('common.back')}
              </Text>
            </Pressable>
          )}
        </View>
        <Text variant="label" numberOfLines={1} style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <View style={[styles.side, styles.right]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.openAssistant')} onPress={openAssistant} hitSlop={8} style={({ pressed }) => [styles.face, pressed && { opacity: 0.6 }]}>
            <Pictogram name="Gezicht" fallback="mood-smile" size={36} />
          </Pressable>
        </View>
      </View>
      {helpBubble && (
        <Pressable accessibilityRole="button" onPress={openAssistant} style={styles.bubble}>
          <View style={styles.bubbleTail} />
          <Text variant="smallBold">{t('common.helpBubble')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: color.white, zIndex: 10 },
  row: { height: layout.headerHeight + 8, flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.gutter - 4 },
  side: { flex: 1, flexDirection: 'row' },
  right: { justifyContent: 'flex-end' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: layout.minTouch },
  backText: { fontSize: 16, lineHeight: 20, letterSpacing: 0.5 },
  title: { flex: 2, textAlign: 'center' },
  face: { width: layout.minTouch, height: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  // Figma: lilac bubble under the face, overlapping the page.
  bubble: {
    position: 'absolute',
    right: layout.gutter - 8,
    bottom: -40,
    backgroundColor: role.accentSoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bubbleTail: {
    position: 'absolute',
    top: -7,
    right: 20,
    width: 14,
    height: 14,
    backgroundColor: role.accentSoft,
    transform: [{ rotate: '45deg' }],
  },
});
