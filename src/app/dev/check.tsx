// Developer view of phases 4 and 5: runs the pa service's check on My Data through the real
// chain (register → binding → CPRMV rule source with cache → edge-rule-engine → TestResult)
// and renders the register's explanation texts for the result. The user-facing check and
// result screens come in phase 6.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { contentLanguage, type Loaded } from '@/domain/content/register';
import { render, type RenderEnv } from '@/domain/content/render';
import type { ExplanationDocument, ServiceDocument } from '@/domain/content/types';
import { sourceValue } from '@/domain/mydata/mydata';
import { myDataContext } from '@/domain/model';
import type { TestResult } from '@/domain/rules/test-result';
import { formatEuro } from '@/features/mydata/format';
import { useT } from '@/i18n';
import { myData } from '@/infra/mydata-store';
import { CONTENT_CHANNEL, contentCache, modelSearchEngine, PA_PROGNOSE_ID, ruleCache, serviceRegister } from '@/infra/services';
import { Button, Gutter, Screen, Text } from '@/ui';
import { radius, role } from '@/ui/tokens';

export default function CheckScreen() {
  const { language } = useT();
  const [result, setResult] = useState<TestResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lang = contentLanguage(language);
  const [service, setService] = useState<Loaded<ServiceDocument> | null>(null);
  const [explanation, setExplanation] = useState<Loaded<ExplanationDocument> | null>(null);

  const loadContent = async (refresh: boolean) => {
    const [s, e] = await Promise.all([
      serviceRegister.service(PA_PROGNOSE_ID, lang, { refresh }),
      serviceRegister.explanation(PA_PROGNOSE_ID, lang, { refresh }),
    ]);
    setService(s);
    setExplanation(e);
  };

  const run = async () => {
    setBusy(true);
    setNote(null);
    try {
      const model = (await modelSearchEngine(lang)).getById(PA_PROGNOSE_ID);
      if (!model) throw new Error('Dienst niet in de catalogus');
      setResult(await model.test(myDataContext(myData.get())));
      await loadContent(false);
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };
  const update = async () => {
    setBusy(true);
    try {
      const r = await (await modelSearchEngine(lang, true)).checkForModelUpdates();
      await loadContent(true);
      setNote(r.map((x) => `${x.decisionKey}: ${x.version === null ? 'offline' : `v${x.version}`}`).join('\n'));
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const scenarios = (result?.outcome as { scenarios?: Record<string, { saldo: number | null; soort: string | null }> } | null)?.scenarios;
  const euro = (n: number | null | undefined) => (n === null || n === undefined ? '–' : formatEuro(n, language));

  return (
    <Screen title="Check (fase 4)" back>
      <Gutter>
        <Text variant="h1">Check uit Mijn gegevens</Text>
        <Text variant="body">Register → binding → CPRMV (met cache) → edge-rule-engine → TestResult → uitleg.</Text>
        <Button label={busy ? 'Bezig…' : 'Voer de check uit'} onPress={run} disabled={busy} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Ververs regels en inhoud" appearance="secondary" onPress={update} disabled={busy} style={{ flex: 1 }} />
          <Button
            label="Wis caches"
            appearance="secondary"
            onPress={() => {
              ruleCache.clear();
              contentCache.clear();
              setNote('Regel- en inhoudcache gewist');
            }}
            style={{ flex: 1 }}
          />
        </View>
        {note && <Text variant="small">{note}</Text>}
      </Gutter>
      {result && (
        <Gutter>
          <View style={styles.card}>
            <Line k="status" v={`${result.status}${result.dmnStatus ? ` (${result.dmnStatus})` : ''}${result.indicative ? ' · indicatief' : ''}`} />
            {result.error && <Line k="fout" v={result.error} />}
            <Line k="regels" v={result.rules ? `${result.rules.decisionKey} v${result.rules.version} · ${result.rules.origin} · opgehaald ${result.rules.fetchedAt.slice(0, 16)}` : '–'} />
            <Line k="peildatum" v={result.peildatum} />
            <Line k="tijden" v={`regels ${Math.round(result.timings.rulesMs)} ms · parse ${Math.round(result.timings.parseMs)} ms · evaluatie ${Math.round(result.timings.evaluateMs)} ms`} />
            {scenarios && (
              <Line k="scenario's" v={Object.entries(scenarios).map(([k, s]) => `${k}: ${s.soort ?? '–'} ${euro(s.saldo)}`).join('\n')} />
            )}
            <Line k="ontbreekt" v={result.missing.map((m) => (m.sourceId ? `${m.code} (${m.sourceId})` : m.code)).join(', ') || '–'} />
            <Line k="redenen" v={result.reasons.map((m) => (m.sourceId ? `${m.code} (${m.sourceId})` : m.code)).join(', ') || '–'} />
            <Line k="acties" v={result.actions.join(', ') || '–'} />
            <Line k="engine" v={result.failures.length ? `${result.failures.length} meldingen` : 'geen meldingen'} />
          </View>
        </Gutter>
      )}
      {result && service && explanation && (
        <Gutter>
          <Explanation result={result} service={service} explanation={explanation} language={lang} />
        </Gutter>
      )}
    </Screen>
  );
}

/** The register's texts for this result, as phase 6 will show them. */
function Explanation({ result, service, explanation, language }: { result: TestResult; service: Loaded<ServiceDocument>; explanation: Loaded<ExplanationDocument>; language: string }) {
  const doc = explanation.doc;
  const sources = myData.get().incomeSources;
  const env: RenderEnv = {
    doc,
    language: explanation.language,
    output: result.outcome as Record<string, unknown> | null,
    payerName: (id) => {
      const s = sources.find((x) => x.id === id);
      const name = s ? sourceValue(s, 'D09') : null;
      return typeof name === 'string' && name ? name : null;
    },
    missing: result.missing,
    peildatum: result.peildatum,
  };
  const key = result.status === 'computed' && result.indicative ? 'indicative' : result.error === 'rulesUnavailable' ? 'rulesUnavailable' : result.status;
  const status = doc.status[key];
  const origin = (l: Loaded<unknown>) =>
    `${l.origin} · ${l.language}${l.language !== language ? ` (gevraagd ${language})` : ''}${l.checkedAt ? ` · ${new Date(l.checkedAt).toISOString().slice(0, 16)}` : ''}`;
  const lines = (items: { code: string; sourceId?: string }[], table: Record<string, Parameters<typeof render>[0]>) =>
    items.map((item) => render(table[item.code], { ...env, item }) ?? `[${item.code}]`).join('\n') || '–';

  return (
    <View style={styles.card}>
      <Line k="dienst" v={`${service.doc.title}\n${service.doc.competentAuthority.name} · ${service.doc.reviewStatus}`} />
      <Line k="inhoud" v={`dienst: ${origin(service)}\nuitleg: ${origin(explanation)}\nkanaal: ${CONTENT_CHANNEL}`} />
      {status && <Line k={status.title} v={status.body} />}
      {result.scopeReason && <Line k="scope" v={doc.scope[result.scopeReason] ?? `[${result.scopeReason}]`} />}
      <Line k="redenen" v={lines(result.reasons, doc.reasons)} />
      <Line k="ontbreekt" v={lines(result.missing, doc.missing)} />
      <Line k="stappen" v={doc.steps.map((s) => `${s.title}: ${render(s.text, env) ?? '–'}`).join('\n\n')} />
      <Line k="scenario's" v={Object.entries(doc.scenarios).map(([k, s]) => `${k}. ${s.title}: ${render(s.text, env) ?? '–'}`).join('\n\n')} />
      <Line k="acties" v={result.actions.map((a) => { const t = doc.actions[a]; return t ? `${t.title}: ${render(t.text, env) ?? '–'}` : `[${a}]`; }).join('\n\n') || '–'} />
      <Line k="contact" v={service.doc.contactPoints.map((c) => `${c.name} ${c.telephone ?? ''}\n${(c.openingHours ?? []).map((h) => `${h.days} ${h.opens}–${h.closes}`).join('\n')}`).join('\n')} />
    </View>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="smallBold">{k}</Text>
      <Text variant="small" selectable>
        {v}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 16, borderRadius: radius.card, backgroundColor: role.surface },
});
