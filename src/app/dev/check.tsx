// Developer view of phase 4: runs the pa service's check on My Data through the real chain
// (binding → CPRMV rule source with cache → edge-rule-engine → TestResult). The user-facing
// check and result screens come in phase 6.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { myDataContext } from '@/domain/model';
import type { TestResult } from '@/domain/rules/test-result';
import { formatEuro } from '@/features/mydata/format';
import { useT } from '@/i18n';
import { myData } from '@/infra/mydata-store';
import { modelSearchEngine, paPrognose, ruleCache } from '@/infra/services';
import { Button, Gutter, Screen, Text } from '@/ui';
import { radius, role } from '@/ui/tokens';

export default function CheckScreen() {
  const { language } = useT();
  const [result, setResult] = useState<TestResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setNote(null);
    setResult(await paPrognose.test(myDataContext(myData.get())));
    setBusy(false);
  };
  const update = async () => {
    setBusy(true);
    const r = await modelSearchEngine.checkForModelUpdates();
    setNote(r.map((x) => `${x.decisionKey}: ${x.version === null ? 'offline' : `v${x.version}`}`).join('\n'));
    setBusy(false);
  };

  const scenarios = (result?.outcome as { scenarios?: Record<string, { saldo: number | null; soort: string | null }> } | null)?.scenarios;
  const euro = (n: number | null | undefined) => (n === null || n === undefined ? '–' : formatEuro(n, language));

  return (
    <Screen title="Check (fase 4)" back>
      <Gutter>
        <Text variant="h1">Check uit Mijn gegevens</Text>
        <Text variant="body">Binding → CPRMV (met cache) → edge-rule-engine → TestResult.</Text>
        <Button label={busy ? 'Bezig…' : 'Voer de check uit'} onPress={run} disabled={busy} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Zoek updates" appearance="secondary" onPress={update} disabled={busy} style={{ flex: 1 }} />
          <Button
            label="Wis regelcache"
            appearance="secondary"
            onPress={() => {
              ruleCache.clear();
              setNote('Regelcache gewist');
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
    </Screen>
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
