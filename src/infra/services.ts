// Composition root for services: the register (content, bindings), the rules (CPRMV, cache,
// engine) and the models built from both. The catalogue decides which models exist.

import { Platform } from 'react-native';

import { ModelSearchEngine } from '@/domain/model';
import type { RuleSource } from '@/domain/rules/ports';
import type { ServiceRegister } from '@/domain/content/register';

import { KvContentCache } from './content/kv-content-cache';
import { CPRMV_BASE, PAGES_BASE, publishedContentBase, type ContentChannel } from './content/registers';
import { RepositoryServiceRegister } from './content/repository-register';
import REPOSITORY_SEED from './content/repository.seed.json';
import { SEED } from './content/seed.generated';
import { CprmvClient } from './rules/cprmv-client';
import { CprmvRuleSource } from './rules/cprmv-rule-source';
import { EdgeRuleEngine } from './rules/engine';
import { KvRuleCache } from './rules/kv-rule-cache';
import { OperatonKeyResolver } from './rules/operaton-key-resolver';
import { PagesDmnStopgap } from './rules/pages-dmn-stopgap';

/**
 * Which publication of the themes and life events the app reads: `main` (released content, the
 * default) or `acc` (content under review). Set at build time with EXPO_PUBLIC_CONTENT_CHANNEL
 * (inlined by Expo). The services come from the service model repository, through the CPRMV API.
 */
export const CONTENT_CHANNEL: ContentChannel = process.env.EXPO_PUBLIC_CONTENT_CHANNEL === 'acc' ? 'acc' : 'main';

export const contentCache = new KvContentCache();
/**
 * The services as the service model repository holds them (the CPSV editor publishes them there),
 * read through the CPRMV API; themes and life events from GitHub Pages. Offline: the build's copy.
 */
export const serviceRegister: ServiceRegister = new RepositoryServiceRegister(CPRMV_BASE, publishedContentBase(CONTENT_CHANNEL), contentCache, { ...SEED, ...REPOSITORY_SEED });

export const ruleCache = new KvRuleCache();
/**
 * The web demo's path on GitHub Pages, e.g. `/pra/demo` (plan phase 9). Set at build time
 * with EXPO_PUBLIC_WEB_BASE_URL; app.config.ts uses the same value for the web export.
 */
export const WEB_BASE_URL = process.env.EXPO_PUBLIC_WEB_BASE_URL ?? '';

/** The rules come through the CPRMV API: on the phone, and in the browser once CPRMV allows it. */
const cprmvRules = new CprmvRuleSource(new OperatonKeyResolver(), new CprmvClient(), ruleCache);
// ⚠ The web demo falls back to copies on GitHub Pages while CPRMV refuses browser requests.
// A stopgap, not the intended way: see rules/pages-dmn-stopgap.ts.
// The copies sit next to the demo, on the page's own site: a same-origin request for public files.
export const ruleSource: RuleSource =
  Platform.OS === 'web' && WEB_BASE_URL
    ? new PagesDmnStopgap(cprmvRules, `${globalThis.location?.origin ?? new URL(PAGES_BASE).origin}${WEB_BASE_URL}/stopgap-rules`, (url, init) =>
        fetch(url, { ...init, credentials: 'omit' }),
      )
    : cprmvRules;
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

/** The PA's service in the repository (the Belastingdienst's Loonheffingen PA). */
export const PA_PROGNOSE_ID = 'loonheffingen-pa';
