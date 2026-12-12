// Resolves a DMN decision key to the CPRMV publication id of its DMN resource.
//
// Temporary: CPRMV can address an Operaton DMN only by deployment id + resource id
// ("reference by name" is CPRMV roadmap item 0.4.4). When that lands, this class is
// replaced by a single CPRMV call. The requests carry no personal data.

import { safeFetch } from '../http';

export const IOU_OPERATON = 'https://operaton.open-regels.nl/engine-rest';

export type ResolvedDecision = {
  key: string;
  version: number;
  deploymentId: string;
  resourceId: string;
  resourceName: string;
  /** Publication id for CPRMV `/raw/{id}`. The date and index are required but ignored. */
  cprmvId: string;
};

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export class OperatonKeyResolver {
  constructor(
    private readonly baseUrl: string = IOU_OPERATON,
    private readonly fetchFn: Fetch = (url, init) => safeFetch(String(url), init),
  ) {}

  async resolve(key: string, version?: number): Promise<ResolvedDecision> {
    const q = version
      ? `key=${encodeURIComponent(key)}&version=${version}`
      : `key=${encodeURIComponent(key)}&latestVersion=true`;
    const defs = await this.getJson<any[]>(`/decision-definition?${q}`);
    const def = defs[0];
    if (!def) throw new Error(`Operaton has no decision definition "${key}"`);

    const resources = await this.getJson<any[]>(`/deployment/${def.deploymentId}/resources`);
    const res = resources.find((r) => r.name === def.resource) ?? resources[0];
    if (!res) throw new Error(`Operaton deployment ${def.deploymentId} has no resources`);

    return {
      key,
      version: def.version,
      deploymentId: def.deploymentId,
      resourceId: res.id,
      resourceName: res.name,
      cprmvId: `DMN1.3_${def.deploymentId}R${res.id}_2026-01-01_1`,
    };
  }

  private async getJson<T>(path: string): Promise<T> {
    const r = await this.fetchFn(this.baseUrl + path, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`Operaton ${path}: HTTP ${r.status}`);
    return (await r.json()) as T;
  }
}
