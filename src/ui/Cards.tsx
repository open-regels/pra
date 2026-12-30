import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { TextLink } from './Button';
import { Icon, Pictogram, type IconName } from './Icon';
import { illustrations } from './proprietary.generated';
import { Text } from './Text';
import { layout, radius, role, shadow } from './tokens';

/** Horizontal, full-bleed row that scrolls past the page gutter, as in the Figma dashboard. */
export function Carousel({ children, gap }: { children: React.ReactNode; gap: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: layout.gutter, gap, paddingVertical: 4 }}>
      {children}
    </ScrollView>
  );
}

/** Theme shortcut: pictogram in a light blue circle with the label underneath. */
export function MenuItem({ label, pictogram, fallback, onPress }: { label: string; pictogram: string; fallback: IconName; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.7 }]}>
      <View style={styles.menuCircle}>
        <Pictogram name={pictogram} fallback={fallback} size={40} />
      </View>
      <Text variant="small" center numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Life-event card: illustration, bold title, two-line description and a centred link. */
export function LifeEventCard({
  title,
  description,
  illustration,
  linkLabel,
  onPress,
}: {
  title: string;
  description: string;
  illustration?: string;
  linkLabel: string;
  onPress?: () => void;
}) {
  const img = illustration ? illustrations[illustration] : undefined;
  return (
    <View style={styles.card}>
      <View style={styles.cardImage}>
        {img ? <Image source={img} style={styles.fill} resizeMode="cover" accessibilityIgnoresInvertColors /> : <Icon name="heart-handshake" size={48} color={role.accent} />}
      </View>
      <Text variant="h3" numberOfLines={2}>
        {title}
      </Text>
      <Text variant="body" numberOfLines={2}>
        {description}
      </Text>
      <View style={styles.cardLink}>
        <TextLink label={linkLabel} onPress={onPress} />
      </View>
    </View>
  );
}

/** "Nieuws en tips": the peach card with orange chevrons (Figma final). */
export function NewsCard({ title, items, onPress }: { title: string; items: readonly string[]; onPress?: (index: number) => void }) {
  return (
    <View style={styles.news}>
      <Text variant="h3">{title}</Text>
      {items.map((item, i) => (
        <Pressable key={item} accessibilityRole="link" onPress={() => onPress?.(i)} style={({ pressed }) => [styles.newsRow, pressed && { opacity: 0.6 }]}>
          <Icon name="chevron-right" size={20} color={role.attention} />
          <Text variant="body" style={{ flex: 1 }}>
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A section heading with an optional link on the right ("Thema's · Bekijk pagina"). */
export function SectionHeader({ title, linkLabel, onLink }: { title: string; linkLabel?: string; onLink?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text variant="h3" style={{ flexShrink: 1 }}>
        {title}
      </Text>
      {linkLabel && <TextLink label={linkLabel} onPress={onLink} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  menuItem: { width: 80, alignItems: 'center', gap: 8 },
  menuCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: role.iconCircle, alignItems: 'center', justifyContent: 'center' },
  card: {
    width: 278,
    backgroundColor: role.surface,
    borderRadius: radius.card,
    padding: 14,
    gap: 12,
    marginVertical: 8,
    ...shadow.card,
  },
  cardImage: { height: 150, borderRadius: radius.card, overflow: 'hidden', backgroundColor: role.iconCircle, alignItems: 'center', justifyContent: 'center' },
  cardLink: { alignItems: 'center' },
  news: { backgroundColor: role.newsCard, borderRadius: radius.card, padding: layout.gutter, gap: 12 },
  newsRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: layout.minTouch, paddingTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
