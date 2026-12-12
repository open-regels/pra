// What the assistant knows when a question comes in: the checked regulations, their texts in
// the app's language, and whether My Data has anything in it. Built fresh for each question,
// so an answer never uses an outcome that My Data has since changed.

import type { AssistantContext, ServiceKnowledge, Translate } from '@/domain/assistant/types';
import { contentLanguage } from '@/domain/content/register';
import { myData } from '@/infra/mydata-store';
import { serviceRegister } from '@/infra/services';

import { renderEnv } from '../regulations/content';
import { regulationsState as regulations, runChecks } from '../regulations/store';

export async function buildContext(appLanguage: string, t: Translate, focus?: string): Promise<AssistantContext> {
  const data = myData.get();
  const myDataFilled = Object.keys(data.fields).length > 0 || data.incomeSources.length > 0;
  const language = contentLanguage(appLanguage);
  if (regulations().language !== language || regulations().status === 'idle') await runChecks(appLanguage);

  const services: ServiceKnowledge[] = await Promise.all(
    regulations().items.map(async ({ service: summary, result }) => {
      const [service, explanation] = await Promise.all([
        serviceRegister.service(summary.identifier, language).catch(() => null),
        serviceRegister.explanation(summary.identifier, language).catch(() => null),
      ]);
      return {
        summary,
        service: service?.doc ?? null,
        explanation: explanation?.doc ?? null,
        // Without data there is no outcome to talk about, only the texts.
        result: myDataFilled ? result : null,
        env: myDataFilled && result && explanation ? renderEnv(result, explanation, data) : null,
      };
    }),
  );
  return { language: appLanguage, t, myDataFilled, services, focus };
}
