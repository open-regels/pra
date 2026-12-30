// The register's texts for one service: its description and its explanation, in the app's
// language (or Dutch, when the reader asks for the authoritative text).

import { useEffect, useState } from 'react';

import { contentLanguage, SOURCE_LANGUAGE, type Loaded } from '@/domain/content/register';
import type { RenderEnv } from '@/domain/content/render';
import type { ExplanationDocument, ServiceDocument } from '@/domain/content/types';
import { sourceValue, type MyData } from '@/domain/mydata/mydata';
import type { TestResult } from '@/domain/rules/test-result';
import { serviceRegister } from '@/infra/services';

export type ServiceContent = { service: Loaded<ServiceDocument>; explanation: Loaded<ExplanationDocument> };

export function useServiceContent(id: string, appLanguage: string, dutch = false) {
  const language = dutch ? SOURCE_LANGUAGE : contentLanguage(appLanguage);
  const key = `${id}|${language}`;
  // Keyed by what was asked, so a stale answer is never taken for the current one; the
  // previous texts stay on screen while another language loads.
  const [state, setState] = useState<{ key: string; content: ServiceContent | null; failed: boolean }>({ key: '', content: null, failed: false });
  useEffect(() => {
    let live = true;
    Promise.all([serviceRegister.service(id, language), serviceRegister.explanation(id, language)])
      .then(([service, explanation]) => live && setState({ key, content: { service, explanation }, failed: false }))
      .catch(() => live && setState((s) => ({ ...s, key, failed: true })));
    return () => {
      live = false;
    };
  }, [id, language, key]);
  const sameService = state.key.startsWith(`${id}|`);
  return { content: sameService ? state.content : null, failed: state.key === key && state.failed };
}

/** The payer's name of an income source, as the citizen sees it in My Data. */
export const payerNameIn = (data: MyData) => (id: string) => {
  const s = data.incomeSources.find((x) => x.id === id);
  const name = s ? sourceValue(s, 'D09') : null;
  return typeof name === 'string' && name ? name : null;
};

/** What a template needs to fill in values for this result. */
export const renderEnv = (result: TestResult, explanation: Loaded<ExplanationDocument>, data: MyData): RenderEnv => ({
  doc: explanation.doc,
  language: explanation.language,
  output: result.outcome,
  payerName: payerNameIn(data),
  missing: result.missing,
  peildatum: result.peildatum,
});
