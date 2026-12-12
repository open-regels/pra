// Info screens (2024 FO ch. 1): three slides on the PRA blue, white text, "Volgende".
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { Button, Icon, Text, type IconName } from '@/ui';
import { illustrations } from '@/ui/proprietary.generated';
import { color, layout } from '@/ui/tokens';

const SLIDES: { n: 1 | 2 | 3; illustration: string; fallback: IconName }[] = [
  { n: 1, illustration: 'user-welcome', fallback: 'list-check' },
  { n: 2, illustration: 'user-login', fallback: 'lock' },
  { n: 3, illustration: 'user-todo', fallback: 'message-circle' },
];

export default function InfoSlides() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const last = index === SLIDES.length - 1;

  const next = () => {
    if (last) return router.push('/onboarding/language');
    scroller.current?.scrollTo({ x: (index + 1) * width, animated: true });
    setIndex(index + 1);
  };

  return (
    <View style={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <Text variant="h1" color={color.white} style={styles.title}>
        {t('onboarding.infoTitle')}
      </Text>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flexGrow: 0 }}
      >
        {SLIDES.map((s) => {
          const img = illustrations[s.illustration];
          return (
            <View key={s.n} style={[styles.slide, { width }]}>
              <View style={styles.blob}>
                {img ? <Image source={img} style={styles.image} resizeMode="contain" accessibilityIgnoresInvertColors /> : <Icon name={s.fallback} size={96} color={color.secondary600} />}
              </View>
              <Text variant="h2" color={color.white} center>
                {t(`onboarding.slide${s.n}Title`)}
              </Text>
              <Text variant="body" color={color.white} center>
                {t(`onboarding.slide${s.n}Body`)}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <View style={styles.dots} accessibilityElementsHidden>
          {SLIDES.map((s, i) => (
            <View key={s.n} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
        <Button
          label={last ? t('onboarding.start') : t('onboarding.next')}
          appearance="secondary"
          onPress={next}
          fullWidth
        />
        {!last && <Button label={t('onboarding.skip')} appearance="subtle" onPress={() => router.push('/onboarding/language')} style={styles.skip} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Alternate theme of the 2024 design system: PRA blue background, white text.
  page: { flex: 1, backgroundColor: color.secondary600, justifyContent: 'space-between' },
  title: { paddingHorizontal: layout.gutter },
  slide: { paddingHorizontal: layout.gutter + 8, gap: 16, alignItems: 'center' },
  blob: { width: 280, height: 220, borderRadius: 110, backgroundColor: color.tertiary100, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: 260, height: 200 },
  footer: { paddingHorizontal: layout.gutter, gap: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 8 },
  dot: { width: 8, height: 4, borderRadius: 2, backgroundColor: color.secondary400 },
  dotOn: { width: 20, backgroundColor: color.white },
  skip: { alignSelf: 'center' },
});
