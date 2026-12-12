// The regulation card of the 2024 Mijn Regelingen screen (Figures 16 and 18): organisation,
// title, the check's status line, and when opened a short preview with links onward.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { render } from '@/domain/content/render';
import { at } from '@/domain/rules/test-result';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { Icon, Text, TextLink, tokens } from '@/ui';

import { renderEnv, useServiceContent } from './content';
import { cardStatus, type CardStatus } from './status';
import type { Regulation } from './store';

const toneColor = (tone: CardStatus['tone']) =>
  ({ green: tokens.role.statusGreen, orange: tokens.role.statusOrange, red: tokens.role.statusRed, grey: tokens.role.textSubtle })[tone];

export function StatusLine({ regulation }: { regulation: Regulation }) {
  const { t } = useT();
  const s = cardStatus(regulation.result);
  const c = toneColor(s.tone);
  return (
    <View style={styles.status}>
      <Icon name={s.icon} size={16} color={c} />
      <Text variant="smallBold" color={c} style={{ flex: 1 }}>
        {t(s.key, s.count === undefined ? undefined : { count: s.count })}
      </Text>
    </View>
  );
}

export function RegulationCard({ regulation }: { regulation: Regulation }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const { service, result } = regulation;
  const id = service.identifier;

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={t('regulations.viewRegulation')}
        onPress={() => setOpen((o) => !o)}
        style={styles.head}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="smallBold" color={tokens.role.accent}>
            {service.competentAuthority.name}
          </Text>
          <Text variant="h4">{service.title}</Text>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={24} />
      </Pressable>
      <StatusLine regulation={regulation} />
      {open && <Preview regulation={regulation} />}
      <View style={styles.links}>
        <TextLink label={t('regulations.viewRegulation')} onPress={() => router.push({ pathname: '/regeling/[id]', params: { id } })} />
        {result && result.status !== 'error' && (
          <TextLink label={t('regulations.viewResult')} onPress={() => router.push({ pathname: '/regeling/[id]/uitkomst', params: { id } })} />
        )}
      </View>
    </View>
  );
}

function Preview({ regulation }: { regulation: Regulation }) {
  const { language } = useT();
  const data = useMyData();
  const { content } = useServiceContent(regulation.service.identifier, language);
  const { result } = regulation;
  const doc = content?.explanation.doc;
  const headline =
    doc && result && result.status === 'computed'
      ? render(doc.summary.texts[String(at(result.outcome, doc.summary.output))], renderEnv(result, content.explanation, data))
      : null;
  return (
    <View style={{ gap: 8 }}>
      <Text variant="small">{regulation.service.description}</Text>
      {headline && <Text variant="bodyBold">{headline}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: tokens.role.surface, borderRadius: tokens.radius.contentArea, padding: 16, gap: 8, ...tokens.shadow.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingTop: 4 },
});
