// Fetches an unchanged DMN document through the CPRMV API.

import { safeFetch } from '../http';

export const CPRMV_ACC = 'https://acc.cprmv.open-regels.nl';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export class CprmvClient {
  constructor(
    private readonly baseUrl: string = CPRMV_ACC,
    private readonly fetchFn: Fetch = (url, init) => safeFetch(String(url), init),
  ) {}

  async getRawDmn(publicationId: string): Promise<string> {
    const r = await this.fetchFn(`${this.baseUrl}/raw/${encodeURIComponent(publicationId)}`);
    const body = await r.text();
    // CPRMV reports errors as HTTP 200 with a JSON body, so check the content, not only the status.
    if (!r.ok || !/<(\w+:)?definitions[\s>]/.test(body.slice(0, 2000))) {
      throw new Error(`CPRMV /raw/${publicationId} did not return DMN: ${body.slice(0, 200)}`);
    }
    return body;
  }
}
