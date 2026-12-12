// Phase 0 spike screen: proves the rule chain and the on-device model on a real Hermes runtime.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import PraAssistant from '../../../modules/pra-assistant/src/PraAssistantModule';
import { createVerifier } from '@/domain/security/pin';
import { CprmvClient } from '@/infra/rules/cprmv-client';
import { OperatonKeyResolver } from '@/infra/rules/operaton-key-resolver';
import { bramExpected, bramInput, paPrognoseDmn } from '@/spikes/fixtures.generated';
import { runGolden, type GoldenReport } from '@/spikes/golden';
import { runZoneCheck } from '@/spikes/zones';
import { Screen } from '@/ui';

type Line = { label: string; ok: boolean; detail: string };

const eur = (n?: number) =>
  n === undefined ? '–' : new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);

function describe(label: string, r: GoldenReport): Line {
  return {
    label,
    ok: r.match,
    detail: r.match
      ? `MATCH · ${r.summary.soortA} ${eur(r.summary.saldoA)} · B ${eur(r.summary.saldoB)} · C ${eur(r.summary.saldoC)}\n` +
        `parse ${r.parseMs.toFixed(0)} ms · evaluate ${r.evaluateMs.toFixed(0)} ms · ${r.warnings.length} warnings`
      : `${r.diffs.length} diffs:\n${r.diffs.slice(0, 8).join('\n')}`,
  };
}

function hermesProbe(): Line {
  const checks: string[] = [];
  try {
    checks.push(`\\p{L}: ${/^\p{L}+$/u.test('Ελληνικάé') ? 'ok' : 'NO MATCH'}`);
  } catch (e) {
    checks.push(`\\p{L}: THROWS ${String(e)}`);
  }
  checks.push(`performance.timeOrigin: ${typeof (globalThis.performance as any)?.timeOrigin}`);
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Amsterdam', hour: 'numeric', timeZoneName: 'short' }).formatToParts(new Date(0));
    checks.push(`Intl zones/formatToParts: ${parts.find((p) => p.type === 'timeZoneName')?.value ?? '?'}`);
  } catch (e) {
    checks.push(`Intl zones: THROWS ${String(e)}`);
  }
  const hermes = (globalThis as any).HermesInternal;
  checks.push(`engine: ${hermes ? `Hermes ${hermes.getRuntimeProperties?.()['OSS Release Version'] ?? ''}` : 'not Hermes'}`);
  return { label: 'Runtime', ok: !checks.some((c) => /THROWS|NO MATCH/.test(c)), detail: checks.join('\n') };
}

// Facts the spike's tool can look up. In phase 7 these come from the service register.
const FACTS: Record<string, string> = {
  bram_uitkomst:
    'Volgens de berekening met de regels van de Belastingdienst (pa_prognose_2026) moet Bram over 2026 ongeveer € 10.635,49 bijbetalen, omdat drie uitkeerders allemaal loonheffingskorting toepassen.',
  oplossing:
    'Twee opties: loonheffingskorting alleen bij de SVB laten toepassen (dan nog € 8.555,97 bijbetalen), of een voorlopige aanslag aanvragen (dan betaalt hij in termijnen en hoeft achteraf niets bij te betalen).',
  contact: 'BelastingTelefoon: 0800-0543, maandag tot en met vrijdag van 8.00 tot 17.00 uur.',
};

const INSTRUCTIONS =
  'Je bent de assistent van de PRA-app van de overheid. Antwoord kort, in eenvoudig Nederlands (B1), alleen met de gegeven feiten. Bedenk zelf geen bedragen.';

async function assistantProbe(): Promise<Line> {
  let a;
  try {
    a = PraAssistant.availability();
  } catch (e) {
    return { label: 'On-device model', ok: false, detail: `module not loaded: ${String(e)}` };
  }
  const langs = `${a.languages.length} languages; nl: ${a.languages.some((l) => l.startsWith('nl'))}, el: ${a.languages.some((l) => l.startsWith('el'))}`;
  if (a.status !== 'available') return { label: 'On-device model', ok: false, detail: `unavailable: ${a.reason}\n${langs}` };
  try {
    // Since phase 7 the facts go in the prompt and the model names those it used.
    const prompt = `Feiten:\n${Object.entries(FACTS).map(([k, v]) => `[${k}] ${v}`).join('\n')}\n\nVraag: Hoeveel moet Bram bijbetalen, en wat kan hij doen?`;
    const r = await PraAssistant.phrase(prompt, INSTRUCTIONS, 20);
    return { label: 'On-device model', ok: r.usedFacts.length > 0, detail: `${r.text}\n\nfacts: ${r.usedFacts.join(', ') || 'none'} · ${r.ms} ms\n${langs}` };
  } catch (e) {
    return { label: 'On-device model', ok: false, detail: `${String(e)}\n${langs}` };
  }
}

export default function SpikeScreen() {
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const add = (l: Line) => setLines((prev) => [...prev, l]);

  const run = async () => {
    setLines([]);
    setBusy(true);
    add(hermesProbe());
    try {
      // Phase 4: FEEL date-times with IANA zones, against Java semantics (as in Node).
      const z = runZoneCheck();
      add({ label: 'FEEL zones', ok: z.ok, detail: z.ok ? Object.entries(z.actual ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n') : [...z.diffs, ...z.failures].join('\n') });
    } catch (e) {
      add({ label: 'FEEL zones', ok: false, detail: String(e) });
    }
    try {
      add(describe('Bram · bundled DMN', runGolden(paPrognoseDmn, structuredClone(bramInput) as any, bramExpected)));
    } catch (e) {
      add({ label: 'Bram · bundled DMN', ok: false, detail: String(e) });
    }
    try {
      const t0 = Date.now();
      const resolved = await new OperatonKeyResolver().resolve('pa_prognose_2026');
      const xml = await new CprmvClient().getRawDmn(resolved.cprmvId);
      const fetchMs = Date.now() - t0;
      const line = describe(`Bram · live (Operaton v${resolved.version} via CPRMV acc)`, runGolden(xml, structuredClone(bramInput) as any, bramExpected));
      add({ ...line, detail: `${line.detail}\nfetch ${fetchMs} ms · ${xml.length} bytes · identical to bundled: ${xml === paPrognoseDmn}` });
    } catch (e) {
      add({ label: 'Bram · live chain', ok: false, detail: String(e) });
    }
    try {
      // Phase 2: cost of one access-code check, to choose the PBKDF2 iteration count.
      const ms: string[] = [];
      for (const n of [30_000, 60_000, 100_000]) {
        const t0 = Date.now();
        await createVerifier('13579', new Uint8Array(16), n);
        ms.push(`${n}: ${Date.now() - t0} ms`);
      }
      add({ label: 'PBKDF2-SHA256', ok: true, detail: ms.join('\n') });
    } catch (e) {
      add({ label: 'PBKDF2-SHA256', ok: false, detail: String(e) });
    }
    add(await assistantProbe());
    setBusy(false);
  };

  return (
    <Screen title="Fase 0" back>
    <View style={styles.page}>
      <Text style={styles.h1}>Fase 0 — spikes</Text>
      <Text style={styles.p}>edge-rule-engine op Hermes, de CPRMV-keten en het on-device model.</Text>
      <Pressable accessibilityRole="button" onPress={run} disabled={busy} style={[styles.button, busy && { opacity: 0.5 }]}>
        <Text style={styles.buttonText}>{busy ? 'Bezig…' : 'Voer de checks uit'}</Text>
      </Pressable>
      {lines.map((l) => (
        <View key={l.label} style={[styles.card, { borderLeftColor: l.ok ? '#39870C' : '#D52B1E' }]}>
          <Text style={styles.h2}>{l.ok ? '✓' : '✗'} {l.label}</Text>
          <Text selectable style={styles.mono}>{l.detail}</Text>
        </View>
      ))}
    </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, gap: 16 },
  h1: { fontSize: 24, fontWeight: '700', color: '#0D2745' },
  h2: { fontSize: 16, fontWeight: '700', color: '#0D2745', marginBottom: 6 },
  p: { fontSize: 16, lineHeight: 24, color: '#0A2750' },
  button: { backgroundColor: '#0D2745', borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 16, borderLeftWidth: 6 },
  mono: { fontFamily: 'Menlo', fontSize: 12, lineHeight: 18, color: '#0A2750' },
});
