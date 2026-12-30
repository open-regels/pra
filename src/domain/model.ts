// The #486 class model, as far as the first service needs it (plan §4.2). Framework-free:
// rules, engine and content come in through the ports.

import type { ServiceRegister } from './content/register';
import type { ServiceSummary } from './content/types';
import type { Value } from './mydata/mydata';
import type { DecisionBinding } from './rules/binding';
import { mapInputs, referenceDate, type Context } from './rules/mapper';
import { RulesUnavailableError, type DecisionEngine, type RuleSource } from './rules/ports';
import { interpret, type TestResult } from './rules/test-result';

export type { Context } from './rules/mapper';

/** What the model needs from the register's description of a service (ServiceSummary). */
export type ServiceDescription = {
  id: string;
  title: string;
  organisation: string;
  /** Inclusive; without it the service applies from no particular day. */
  validFrom?: string;
  /** Exclusive, as CPRMV's validUntil: on this day the service no longer applies. */
  validUntil?: string;
};

/** The model's description from the register's catalogue entry. */
export const describe = (s: ServiceSummary): ServiceDescription => ({
  id: s.identifier,
  title: s.title,
  organisation: s.competentAuthority.name,
  validFrom: s.validFrom,
  validUntil: s.validUntil,
});

/** The base context: My Data as it is. */
export const myDataContext = (myData: Context['myData'], now = new Date()): Context => ({ myData, now });

/** SearchFilterProfileContext: My Data with what-if choices on top ("Kijk vooruit"). */
export const withOptions = (ctx: Context, options: Record<string, Value>): Context => ({
  ...ctx,
  options: { ...ctx.options, ...options },
});

export type NotAvailable = { available: false; reason: 'notImplemented' };
const notAvailable: NotAvailable = { available: false, reason: 'notImplemented' };

const elapsed = (t0: number) => Date.now() - t0;

export class Model {
  constructor(
    readonly description: ServiceDescription,
    readonly binding: DecisionBinding,
    private readonly rules: RuleSource,
    private readonly engine: DecisionEngine,
  ) {}

  get id() {
    return this.description.id;
  }

  validOnDate(isoDate: string): boolean {
    const { validFrom, validUntil } = this.description;
    return (!validFrom || isoDate >= validFrom) && (!validUntil || isoDate < validUntil);
  }

  /**
   * Runs the check: maps the context, loads the DMN (first use: through CPRMV), evaluates,
   * and interprets the output. Never throws; problems become status 'error'.
   */
  async test(ctx: Context): Promise<TestResult> {
    const peildatum = referenceDate(ctx);
    const base = {
      serviceId: this.id,
      peildatum,
      evaluatedAt: ctx.now.toISOString(),
    };
    const { inputs, missing } = mapInputs(this.binding, ctx);
    const outOfScope = (this.binding.appliesWhen ?? []).find((c) => inputs[c.input] != null && inputs[c.input] !== c.equals);
    if (outOfScope) {
      return { ...this.emptyResult(base, 0), status: 'notApplicable', scopeReason: outOfScope.reason };
    }
    if (missing.length > 0) {
      return {
        ...base,
        status: 'missingData',
        dmnStatus: null,
        indicative: false,
      attention: false,
        outcome: null,
        missing,
        reasons: [],
        scopeReason: null,
        actions: [],
        trace: [],
        failures: [],
        rules: null,
        timings: { rulesMs: 0, parseMs: 0, evaluateMs: 0 },
      };
    }

    const t0 = Date.now();
    let loaded;
    try {
      loaded = await this.rules.load({ decisionKey: this.binding.decisionKey, version: this.binding.version });
    } catch (e) {
      return this.errorResult(base, e instanceof RulesUnavailableError ? 'rulesUnavailable' : String(e), elapsed(t0));
    }
    const rulesMs = elapsed(t0);
    const rules = {
      decisionKey: loaded.decisionKey,
      version: loaded.version,
      origin: loaded.origin,
      fetchedAt: loaded.fetchedAt,
      publicationId: loaded.publicationId,
    };

    try {
      const evaluation = this.engine.evaluate(loaded, inputs, this.binding.decisions);
      return {
        ...base,
        ...interpret(this.binding.outputs, evaluation, missing),
        rules,
        timings: { rulesMs, parseMs: evaluation.parseMs, evaluateMs: evaluation.evaluateMs },
      };
    } catch (e) {
      return { ...this.errorResult(base, String(e), rulesMs), rules };
    }
  }

  /** Applying through the app: not available yet (wallets, plan §2). */
  request(_ctx: Context): Promise<NotAvailable> {
    return Promise.resolve(notAvailable);
  }

  /** Background notifications: not available yet. */
  notify(_ctx: Context): Promise<NotAvailable> {
    return Promise.resolve(notAvailable);
  }

  private errorResult(base: Pick<TestResult, 'serviceId' | 'peildatum' | 'evaluatedAt'>, error: string, rulesMs: number): TestResult {
    return { ...this.emptyResult(base, rulesMs), error };
  }

  /** A result without an evaluation: status 'error' unless the caller says otherwise. */
  private emptyResult(base: Pick<TestResult, 'serviceId' | 'peildatum' | 'evaluatedAt'>, rulesMs: number): TestResult {
    return {
      ...base,
      status: 'error',
      dmnStatus: null,
      indicative: false,
      attention: false,
      outcome: null,
      missing: [],
      reasons: [],
      scopeReason: null,
      actions: [],
      trace: [],
      failures: [],
      rules: null,
      timings: { rulesMs, parseMs: 0, evaluateMs: 0 },
    };
  }
}

/** Finds the services that apply to a context (plan §4.2 ModelSearchEngine). */
export class ModelSearchEngine {
  constructor(
    readonly models: Model[],
    private readonly rules: RuleSource,
  ) {}

  /** A model for every service in the register's catalogue that has a usable binding. */
  static async fromRegister(
    register: ServiceRegister,
    language: string,
    rules: RuleSource,
    engine: DecisionEngine,
    refresh = false,
  ): Promise<ModelSearchEngine> {
    const { doc: catalog } = await register.catalog(language, { refresh });
    const models = await Promise.all(
      catalog.services.map(async (s) => {
        try {
          const { doc: binding } = await register.binding(s.identifier, { refresh });
          return new Model(describe(s), binding, rules, engine);
        } catch {
          return null; // Without its binding a service cannot be checked; it is left out.
        }
      }),
    );
    return new ModelSearchEngine(
      models.filter((m): m is Model => m !== null),
      rules,
    );
  }

  getById(id: string): Model | undefined {
    return this.models.find((m) => m.id === id);
  }

  /** Every model valid on the reference date, tested against the context. */
  async search(ctx: Context): Promise<TestResult[]> {
    const day = referenceDate(ctx);
    return Promise.all(this.models.filter((m) => m.validOnDate(day)).map((m) => m.test(ctx)));
  }

  /** Asks the server for newer rule versions (at most daily is the caller's policy). */
  async checkForModelUpdates(): Promise<{ decisionKey: string; version: number | null }[]> {
    return Promise.all(
      this.models.map(async (m) => {
        try {
          const r = await this.rules.load({ decisionKey: m.binding.decisionKey, version: m.binding.version }, { forceCheck: true });
          return { decisionKey: r.decisionKey, version: r.version };
        } catch {
          return { decisionKey: m.binding.decisionKey, version: null };
        }
      }),
    );
  }
}
