// How the outcome was reached (the 2024 design's judge's-gavel link): every calculation rule
// with what it does, the law it rests on and its outcome here, then the amounts and
// percentages used, with those still to be confirmed marked.
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatEuro, render } from '@/domain/content/render';
import { at } from '@/domain/rules/test-result';
import { renderEnv, useServiceContent } from '@/features/regulations/content';
import { openHref } from '@/features/regulations/parts';
import { findRegulation, useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { Gutter, Screen, Text, TextLink, tokens } from '@/ui';

type Parameter = { code: string; waarde: number; eenheid?: string; status?: string };

export default function BasisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useT();
  const { content } = useServiceContent(id, language);
  const result = findRegulation(useRegulations(language), id)?.result ?? null;
  const data = useMyData();
  if (!content || !result) return <Screen title={t('result.basisTitle')} back>{null}</Screen>;

  const e = content.explanation.doc;
  const env = renderEnv(result, content.explanation, data);
  const laws = new Map(content.service.doc.legalResources.map((r) => [r.identifier, r]));
  const parameters = (at(result.outcome, 'parameters.waarden') as Parameter[] | undefined) ?? [];
  const number = (p: Parameter) =>
    p.eenheid === 'PROCENT' ? `${new Intl.NumberFormat(env.language, { maximumFractionDigits: 3 }).format(p.waarde)}%` : formatEuro(p.waarde, env.language);

  return (
    <Screen title={t('result.basisTitle')} back assistantFocus={id}>
      <Gutter>
        <Text variant="h1">{t('result.basisTitle')}</Text>
        <Text variant="body">{t('result.basisIntro')}</Text>
        {Object.entries(e.rules).map(([code, rule]) => {
          const law = rule.legalResource ? laws.get(rule.legalResource) : undefined;
          return (
            <View key={code} style={styles.card}>
              <Text variant="smallBold" color={tokens.role.accent}>
                {code}
              </Text>
              <Text variant="h4">{rule.description}</Text>
              <Text variant="small" color={tokens.role.textSubtle}>
                {rule.legalBasis}
              </Text>
              {rule.outcome && <Text variant="bodyBold">{render(rule.outcome, env)}</Text>}
              {rule.articles?.length
                ? rule.articles.map((a) => <TextLink key={a.uri} label={a.title} icon="scale" onPress={() => openHref(a.uri)} />)
                : law && <TextLink label={t('result.law')} icon="scale" onPress={() => openHref(law.uri)} />}
            </View>
          );
        })}

        {parameters.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text variant="h3">{t('result.parametersTitle')}</Text>
            {parameters.map((p) => (
              <View key={p.code} style={styles.row}>
                <Text variant="small" style={{ flex: 1 }}>
                  {e.parameterLabels[p.code] ?? p.code}
                  {p.status === 'TE_BEVESTIGEN' ? ` (${t('result.toConfirm')})` : ''}
                </Text>
                <Text variant="smallBold">{number(p)}</Text>
              </View>
            ))}
          </View>
        )}
      </Gutter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: tokens.role.surface, borderRadius: tokens.radius.contentArea, padding: 16, gap: 6 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tokens.role.border },
});
