// Pieces shared by the explanation page and the result screen.

import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import type { Loaded } from '@/domain/content/register';
import type { ContactPoint, ReviewStatus } from '@/domain/content/types';
import { useT } from '@/i18n';
import { Button, Icon, Text, TextLink, tokens } from '@/ui';

/** Opens a content link: a web page, a phone number, or a screen in the app (`pra:`). */
export function openHref(href: string) {
  if (href.startsWith('pra:')) {
    const path = href.slice('pra:'.length);
    if (path === 'mydata/income/new') router.push({ pathname: '/mydata/income/[id]', params: { id: 'new' } });
    else router.push('/mydata');
    return;
  }
  void Linking.openURL(href);
}

/**
 * Says when a text is not the authoritative one: a machine translation (with the Dutch text
 * one tap away, plan §6.4) or a Dutch draft.
 */
export function ReviewNotice({
  doc,
  dutch,
  onToggle,
}: {
  doc: Loaded<{ reviewStatus: ReviewStatus }>;
  dutch: boolean;
  onToggle: () => void;
}) {
  const { t } = useT();
  const translated = doc.doc.reviewStatus === 'machine-translated';
  if (!translated && !dutch && doc.doc.reviewStatus !== 'draft') return null;
  return (
    <View style={styles.notice}>
      <Icon name="language" size={20} color={tokens.role.textSubtle} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="small" color={tokens.role.textSubtle}>
          {translated ? t('regulation.machineTranslated') : t('regulation.draft')}
        </Text>
        {(translated || dutch) && <TextLink label={dutch ? t('regulation.showTranslation') : t('regulation.showDutch')} onPress={onToggle} />}
      </View>
    </View>
  );
}

export function ContactPoints({ points }: { points: ContactPoint[] }) {
  const { t } = useT();
  return (
    <View style={{ gap: 16 }}>
      {points.map((p) => (
        <View key={p.name} style={{ gap: 8 }}>
          <Text variant="h4">{p.name}</Text>
          {p.description && <Text variant="body">{p.description}</Text>}
          {(p.openingHours ?? []).map((h) => (
            <View key={h.days} style={styles.hours}>
              <Text variant="small" style={{ flex: 1 }}>
                {h.days}
              </Text>
              <Text variant="smallBold">
                {h.opens}–{h.closes}
              </Text>
            </View>
          ))}
          {p.telephone && (
            <Button label={t('regulation.call', { number: p.telephone })} icon="phone" appearance="secondary" onPress={() => openHref(`tel:${p.telephone!.replace(/[^\d+]/g, '')}`)} />
          )}
          {p.telephoneAbroad && (
            <Text variant="small" color={tokens.role.textSubtle} selectable>
              {t('regulation.fromAbroad', { number: p.telephoneAbroad })}
            </Text>
          )}
          {p.contactPage && <TextLink label={t('regulation.contactPage')} onPress={() => openHref(p.contactPage!)} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: tokens.radius.contentArea, backgroundColor: tokens.role.surface },
  hours: { flexDirection: 'row', gap: 8 },
});
