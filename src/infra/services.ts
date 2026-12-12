// Composition root for the rules: the models the app knows, wired to CPRMV, the cache and
// the engine. Until the service register exists (phase 5) the one service and its binding
// are bundled; the binding file is already in the register's publication format.
import binding from '../../content/bindings/pa_prognose_2026.json';

import { Model, ModelSearchEngine, type ServiceDescription } from '@/domain/model';
import type { DecisionBinding } from '@/domain/rules/binding';

import { CprmvClient } from './rules/cprmv-client';
import { CprmvRuleSource } from './rules/cprmv-rule-source';
import { EdgeRuleEngine } from './rules/engine';
import { KvRuleCache } from './rules/kv-rule-cache';
import { OperatonKeyResolver } from './rules/operaton-key-resolver';

const PA_PROGNOSE: ServiceDescription = {
  id: 'pa-prognose-inkomstenbelasting-2026',
  title: 'Inkomstenbelasting 2026: bijbetalen of terugkrijgen',
  organisation: 'Belastingdienst',
  validFrom: '2026-01-01',
  validUntil: '2027-12-31',
};

export const ruleCache = new KvRuleCache();
export const ruleSource = new CprmvRuleSource(new OperatonKeyResolver(), new CprmvClient(), ruleCache);
const engine = new EdgeRuleEngine();

export const paPrognose = new Model(PA_PROGNOSE, binding as DecisionBinding, ruleSource, engine);
export const modelSearchEngine = new ModelSearchEngine([paPrognose], ruleSource);
