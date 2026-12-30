// The result of a check: the headline amount, what is missing or uncertain, the three
// scenarios, why the amount is what it is, what to do, and how it was calculated.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { render, type RenderEnv } from '@/domain/content/render';
import type { ExplanationDocument } from '@/domain/content/types';
import { at, type TestResult } from '@/domain/rules/test-result';
import { renderEnv, useServiceContent } from '@/features/regulations/content';
import { missingTarget } from '@/features/regulations/missing';
import { openHref, ReviewNotice } from '@/features/regulations/parts';
import { StatusLine } from '@/features/regulations/RegulationCard';
import { statusKey } from '@/features/regulations/status';
import { findRegulation, runChecks, useRegulations } from '@/features/regulations/store';
import { formatDate } from '@/features/mydata/format';
import { useServiceData } from '@/features/mydata/service-data';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { Button, Carousel, EmptyState, Gutter, Screen, Text, TextLink, tokens } from '@/ui';

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useT();
  const [dutch, setDutch] = useState(false);
  const { content, failed } = useServiceContent(id, language, dutch);
  const state = useRegulations(language);
  const regulation = findRegulation(state, id);
  const data = useMyData();
  const result = regulation?.result ?? null;

  // The run is over without a result for this service: it could not be checked.
  if (failed || (!result && (state.status === 'ready' || state.status === 'error'))) {
    return (
      <Screen title={t('result.title')} back>
        <EmptyState icon="alert-triangle" title={t('regulation.notFound')} body={t('regulations.statusUnavailable')} />
      </Screen>
    );
  }
  if (!content || !result) {
    return (
      <Screen title={t('result.title')} back>
        <Gutter>
          <ActivityIndicator color={tokens.role.action} />
          <Text variant="body" center>
            {t('regulations.checking')}
          </Text>
        </Gutter>
      </Screen>
    );
  }

  const e = content.explanation.doc;
  const env = renderEnv(result, content.explanation, data);
  const status = e.status[statusKey(result)];
  const computed = result.status === 'computed';
  const headline = computed ? render(e.summary.texts[String(at(result.outcome, e.summary.output))], env) : null;

  return (
    <Screen title={t('result.title')} back assistantFocus={id}>
      <Gutter gap={24}>
        <View style={{ gap: 4 }}>
          <Text variant="smallBold" color={tokens.role.accent}>
            {content.service.doc.competentAuthority.name}
          </Text>
          <Text variant="h1">{e.resultTitle}</Text>
        </View>

        <View style={styles.card}>
          <StatusLine regulation={regulation!} />
          {headline && <Text variant="h2">{headline}</Text>}
          {status && (
            <View style={{ gap: 4 }}>
              <Text variant="h4">{status.title}</Text>
              <Text variant="body">{status.body}</Text>
            </View>
          )}
          {result.scopeReason && <Text variant="body">{e.scope[result.scopeReason] ?? ''}</Text>}
        </View>

        <ReviewNotice doc={content.explanation} dutch={dutch} onToggle={() => setDutch((d) => !d)} />

        {result.missing.length > 0 && <Missing result={result} doc={e} env={env} />}

        {result.reasons.length > 0 && (
          <Section title={t('result.reasonsTitle')}>
            {result.reasons.map((r) => (
              <Bullet key={`${r.code}-${r.sourceId ?? ''}`}>{render(e.reasons[r.code], { ...env, item: r }) ?? r.code}</Bullet>
            ))}
          </Section>
        )}
      </Gutter>

      {computed && Object.keys(e.scenarios).length > 0 && (
        <View style={{ gap: 12 }}>
          <Gutter>
            <Text variant="h3">{t('result.scenariosTitle')}</Text>
          </Gutter>
          <Carousel gap={12}>
            {Object.entries(e.scenarios).map(([key, s]) => (
              <View key={key} style={styles.scenario}>
                <Text variant="smallBold" color={tokens.role.accent}>
                  {key}
                </Text>
                <Text variant="h4">{s.title}</Text>
                {s.text && <Text variant="body">{render(s.text, env)}</Text>}
              </View>
            ))}
          </Carousel>
        </View>
      )}

      <Gutter gap={24}>
        {computed && e.steps.length > 0 && (
          <Section title={t('result.whyTitle')}>
            {e.steps.map((step, i) => (
              <View key={step.id} style={styles.step}>
                <View style={styles.stepNumber}>
                  <Text variant="smallBold" color={tokens.role.surface}>
                    {i + 1}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="h4">{step.title}</Text>
                  <Text variant="body">{render(step.text, env)}</Text>
                </View>
              </View>
            ))}
          </Section>
        )}

        {result.actions.length > 0 && (
          <Section title={t('result.actionsTitle')}>
            {result.actions.map((a) => {
              const action = e.actions[a];
              if (!action) return null;
              return (
                <View key={a} style={styles.card}>
                  <Text variant="h4">{action.title}</Text>
                  <Text variant="body">{render(action.text, env)}</Text>
                  {action.href && action.linkText && <TextLink label={action.linkText} onPress={() => openHref(action.href!)} />}
                </View>
              );
            })}
          </Section>
        )}

        <TextLink
          label={t('regulation.editData')}
          icon="user-circle"
          onPress={() => router.push({ pathname: '/mydata/regeling/[id]', params: { id, from: 'service' } })}
        />
        {result.outcome && (
          <TextLink label={t('result.basis')} icon="scale" onPress={() => router.push({ pathname: '/regeling/[id]/onderbouwing', params: { id } })} />
        )}
        <TextLink
          label={t('common.openAssistant')}
          icon="message-circle"
          onPress={() => router.push({ pathname: '/assistant', params: { focus: id, q: t('assistant.suggest.why') } })}
        />

        <Button label={t('result.recheck')} appearance="secondary" disabled={state.status === 'loading'} onPress={() => runChecks(language)} />

        {result.rules && (
          <Text variant="small" color={tokens.role.textSubtle}>
            {t('result.rulesVersion', {
              decision: result.rules.decisionKey,
              version: result.rules.version,
              fetched: formatDate(result.rules.fetchedAt.slice(0, 10), language),
              peildatum: formatDate(result.peildatum, language),
            })}
          </Text>
        )}
      </Gutter>
    </Screen>
  );
}

function Missing({ result, doc, env }: { result: TestResult; doc: ExplanationDocument; env: RenderEnv }) {
  const { t, language } = useT();
  const declared = useServiceData(language).services.flatMap((s) => s.fields.filter((f) => f.def.group === 'service').map((f) => f.def.id));
  return (
    <Section title={t('result.missingTitle')}>
      <Text variant="body">{t('result.missingIntro')}</Text>
      {result.missing.map((m) => {
        const target = missingTarget(m, result.serviceId, declared);
        return (
          <View key={`${m.code}-${m.sourceId ?? ''}`} style={styles.missing}>
            <Text variant="body" style={{ flex: 1 }}>
              {render(doc.missing[m.code], { ...env, item: m }) ?? doc.inputLabels[m.code] ?? m.code}
            </Text>
            {target && <TextLink label={t('result.fillIn')} onPress={() => router.push(target)} />}
          </View>
        );
      })}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Text variant="h3">{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Text variant="body">•</Text>
      <Text variant="body" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: tokens.role.surface, borderRadius: tokens.radius.contentArea, padding: 16, gap: 12, ...tokens.shadow.card },
  scenario: { width: 260, backgroundColor: tokens.role.surface, borderRadius: tokens.radius.contentArea, padding: 16, gap: 8, ...tokens.shadow.card },
  step: { flexDirection: 'row', gap: 12 },
  stepNumber: { width: 28, height: 28, borderRadius: tokens.radius.round, backgroundColor: tokens.role.heading, alignItems: 'center', justifyContent: 'center' },
  missing: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: tokens.role.surface, borderRadius: tokens.radius.contentArea, padding: 12 },
});
