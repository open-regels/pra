// Developer screen: the assistant's evaluation set on the device (plan phase 7). Runs every
// question in one language through the shared AssistantService, with the current My Data
// (load Bram first), and compares recognising the question by the sentence model (as in the
// app), by keywords only, and by the on-device language model. Rewording by the model can be
// switched on here; it is off in the app.

import { useState } from 'react';
import { Share, View } from 'react-native';

import { EVAL } from '@/domain/assistant/eval';
import { CONFIDENCE } from '@/domain/assistant/intent/classify';
import type { AssistantOptions } from '@/domain/assistant/service';
import type { Answer } from '@/domain/assistant/types';
import { buildContext } from '@/features/assistant/context';
import { runChecks } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { assistant, modelAvailability } from '@/infra/assistant/model';
import { Button, ChoiceChips, Gutter, Screen, Text, tokens } from '@/ui';

type Row = { q: string; expected: string; answer: Answer };
const LANGUAGES = Object.keys(EVAL);
const ok = (b: boolean) => (b ? tokens.role.success : tokens.role.danger);

export default function AssistantEval() {
  const { tFor, language: appLanguage } = useT();
  const [language, setLanguage] = useState('nl');
  const [recognise, setRecognise] = useState<AssistantOptions['recognise']>(assistant.options.recognise);
  const [phrase, setPhrase] = useState<'off' | 'on'>(assistant.options.phrase ? 'on' : 'off');
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const a = modelAvailability();

  const run = async () => {
    setBusy(true);
    setRows([]);
    const app = { ...assistant.options };
    assistant.options.recognise = recognise;
    assistant.options.phrase = phrase === 'on';
    // Everything in the language under test: the app's own texts as well as the content.
    const ctx = await buildContext(language, tFor(language));
    for (const c of EVAL[language]) {
      const answer = await assistant.ask(c.q, { ...ctx, language });
      setRows((r) => [...r, { q: c.q, expected: c.intent, answer }]);
    }
    // Back to the app's setting, and Mijn Regelingen back in the app's language.
    Object.assign(assistant.options, app);
    await runChecks(appLanguage);
    setBusy(false);
  };

  const count = (f: (r: Row) => boolean) => rows.filter(f).length;
  const embedded = rows.filter((r) => r.answer.recognition?.sentenceIntent);
  const sentenceMs = embedded.length ? Math.round(embedded.reduce((s, r) => s + (r.answer.recognition?.ms ?? 0), 0) / embedded.length) : 0;
  const unsure = count((r) => (r.answer.recognition?.confidence ?? 1) < CONFIDENCE);
  const asked = rows.filter((r) => r.answer.recognition?.modelIntent);
  const classifyMs = asked.length ? Math.round(asked.reduce((s, r) => s + (r.answer.recognition?.ms ?? 0), 0) / asked.length) : 0;
  const errors = rows.reduce<Record<string, number>>((n, r) => {
    const e = r.answer.recognition?.error;
    return e ? { ...n, [e]: (n[e] ?? 0) + 1 } : n;
  }, {});
  const model = rows.filter((r) => r.answer.provider === 'model');
  const fallbacks = rows.reduce<Record<string, number>>((n, r) => (r.answer.fallback ? { ...n, [r.answer.fallback]: (n[r.answer.fallback] ?? 0) + 1 } : n), {});
  const summary = [
    `Herkenning: trefwoorden ${count((r) => r.answer.recognition?.keywordIntent === r.expected)}/${rows.length}`,
    embedded.length ? `zinsmodel ${count((r) => r.answer.recognition?.sentenceIntent === r.expected)}/${embedded.length} (gem. ${sentenceMs} ms; onzeker ${unsure})` : '',
    asked.length ? `taalmodel ${count((r) => r.answer.recognition?.modelIntent === r.expected)}/${asked.length} (gem. ${classifyMs} ms)` : '',
    `gebruikt ${count((r) => r.answer.intent === r.expected)}/${rows.length}`,
    Object.keys(errors).length ? `modelfouten: ${Object.entries(errors).map(([k, v]) => `${k} ${v}`).join(', ')}` : '',
    phrase === 'on' ? `Herformulering: ${model.length} getoond; teruggevallen: ${Object.entries(fallbacks).map(([k, v]) => `${k} ${v}`).join(', ') || 'geen'}` : '',
  ]
    .filter(Boolean)
    .join('. ');

  const line = (r: Row) => {
    const rec = r.answer.recognition;
    const sentence = rec?.sentenceIntent ? ` · zinsmodel: ${rec.sentenceIntent} (${rec.confidence!.toFixed(2)}, ${rec.ms} ms)${rec.alternatives ? `, vraagt: ${rec.alternatives.join('/')}` : ''}` : '';
    return `gebruikt: ${rec?.by} · trefwoorden: ${rec?.keywordIntent}${sentence}${rec?.modelIntent ? ` · taalmodel: ${rec.modelIntent} (${rec.ms} ms)` : ''}${rec?.error ? ` · modelfout: ${rec.error}${rec.detail ? ` (${rec.detail})` : ''}` : ''} · verwacht: ${r.expected}`;
  };

  // The whole run as plain text, to paste elsewhere (in the simulator: Share, then Copy).
  const share = () => {
    const lines = rows.map((r, i) =>
      [
        `${i + 1}. ${r.q}`,
        `   ${line(r)}`,
        `   getoond (${r.answer.provider}${r.answer.fallback ? `, ${r.answer.fallback}` : ''}): ${r.answer.text.replace(/\n+/g, ' / ')}`,
        r.answer.model && r.answer.provider !== 'model' ? `   model (niet getoond): ${r.answer.model.text.replace(/\n+/g, ' / ')} · feiten: ${r.answer.model.usedFacts.join(', ') || 'geen'}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    );
    void Share.share({ message: [`Assistent-evaluatie, taal ${language}, taalmodel ${a.status}, herkenning ${recognise}, herformulering ${phrase}`, summary, '', ...lines].join('\n') });
  };

  return (
    <Screen title="Assistent: evaluatie" back>
      <Gutter>
        <Text variant="small">
          Taalmodel: {a.status}
          {a.reason ? ` (${a.reason})` : ''}; {a.languages.length} talen. Gebruikt Mijn gegevens zoals ze nu zijn: laad eerst Bram.
        </Text>
        <ChoiceChips label="Taal" options={LANGUAGES.map((l) => ({ value: l, label: l }))} value={language} onChange={setLanguage} />
        <ChoiceChips
          label="Herkenning"
          options={[
            { value: 'sentences', label: 'zinsmodel (zoals in de app)' },
            { value: 'keywords', label: 'trefwoorden' },
            { value: 'model', label: 'taalmodel' },
          ]}
          value={recognise}
          onChange={setRecognise}
        />
        <ChoiceChips
          label="Herformulering door het taalmodel"
          options={[
            { value: 'off', label: 'uit (zoals in de app)' },
            { value: 'on', label: 'aan' },
          ]}
          value={phrase}
          onChange={setPhrase}
        />
        <Button label={busy ? `Bezig… ${rows.length}/${EVAL[language].length}` : 'Voer de evaluatie uit'} disabled={busy} onPress={run} />
        {rows.length > 0 && (
          <Text variant="bodyBold" selectable>
            {summary}
          </Text>
        )}
        {rows.length > 0 && !busy && <Button label="Deel de resultaten" icon="send" appearance="secondary" onPress={share} />}
      </Gutter>
      <Gutter gap={12}>
        {rows.map((r, i) => (
          <View key={i} style={{ gap: 4, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: tokens.role.border }}>
            <Text variant="smallBold" color={ok(r.answer.intent === r.expected)}>
              {r.q}
            </Text>
            <Text variant="small" color={tokens.role.textSubtle}>
              {line(r)}
            </Text>
            <Text variant="small" selectable>
              {r.answer.text}
            </Text>
            {r.answer.model && r.answer.provider !== 'model' && (
              <Text variant="small" color={tokens.role.danger} selectable>
                Model (niet getoond): {r.answer.model.text} · feiten: {r.answer.model.usedFacts.join(', ') || 'geen'}
              </Text>
            )}
          </View>
        ))}
      </Gutter>
    </Screen>
  );
}
