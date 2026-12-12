// Composition root for services: the register (content, bindings), the rules (CPRMV, cache,
// engine) and the models built from both. The catalogue decides which models exist.

import { ModelSearchEngine } from '@/domain/model';
import type { ServiceRegister } from '@/domain/content/register';

import { KvContentCache } from './content/kv-content-cache';
import { publishedContentBase, PublishedContentServiceRegister, type ContentChannel } from './content/registers';
import { SEED } from './content/seed.generated';
import { CprmvClient } from './rules/cprmv-client';
import { CprmvRuleSource } from './rules/cprmv-rule-source';
import { EdgeRuleEngine } from './rules/engine';
import { KvRuleCache } from './rules/kv-rule-cache';
import { OperatonKeyResolver } from './rules/operaton-key-resolver';

/**
 * Which publication the app reads: `main` (released content, the default) or `acc` (content
 * under review). Set at build time with EXPO_PUBLIC_CONTENT_CHANNEL (inlined by Expo).
 */
export const CONTENT_CHANNEL: ContentChannel = process.env.EXPO_PUBLIC_CONTENT_CHANNEL === 'acc' ? 'acc' : 'main';

export const contentCache = new KvContentCache();
export const serviceRegister: ServiceRegister = new PublishedContentServiceRegister(publishedContentBase(CONTENT_CHANNEL), contentCache, SEED);

export const ruleCache = new KvRuleCache();
export const ruleSource = new CprmvRuleSource(new OperatonKeyResolver(), new CprmvClient(), ruleCache);
const decisionEngine = new EdgeRuleEngine();

let engineFor: { language: string; engine: Promise<ModelSearchEngine> } | null = null;

/** The models for the app's language, loaded once; `refresh` asks the register again. */
export function modelSearchEngine(language: string, refresh = false): Promise<ModelSearchEngine> {
  if (!engineFor || engineFor.language !== language || refresh) {
    const engine = ModelSearchEngine.fromRegister(serviceRegister, language, ruleSource, decisionEngine, refresh);
    engineFor = { language, engine };
    engine.catch(() => (engineFor = null));
  }
  return engineFor.engine;
}

export const PA_PROGNOSE_ID = 'pa-prognose-inkomstenbelasting-2026';
