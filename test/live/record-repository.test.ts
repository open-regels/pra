// Records the service model repository, as the CPRMV API serves it, for the build and the tests.
// Network-dependent: it runs only with RECORD=1, as `npm run content:record` (which passes -u, so
// Vitest's file snapshots write the two files). Run it after a service in the repository changes,
// then `npm test`.
//   src/infra/content/repository.seed.json   the register's documents, the app's offline copy
//   test/fixtures/repository/answers.json    the CPRMV answers they were made of
import { describe, expect, it } from 'vitest';

import { CONTENT_LANGUAGES } from '../../src/domain/content/register';
import { cacheKeyOf, MemoryContentCache, type Fetcher } from '../../src/infra/content/document-register';
import { CPRMV_BASE, PAGES_BASE } from '../../src/infra/content/registers';
import { RepositoryServiceRegister, type Recording } from '../../src/infra/content/repository-register';
import { safeFetch } from '../../src/infra/http';

const json = (value: unknown) => `${JSON.stringify(value, null, 1)}\n`;
const sorted = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

describe.runIf(process.env.RECORD)('recording the service model repository', () => {
  it('asks for every document of every service, in every language, and keeps them', async () => {
    const answers: Recording = {};
    const recording: Fetcher = async (url, init) => {
      const res = await safeFetch(url, init, 60_000);
      if (url.startsWith(CPRMV_BASE))
        answers[url] = {
          status: res.status,
          body: res.status === 200 ? await res.clone().json() : null,
        };
      return res;
    };
    const register = new RepositoryServiceRegister(CPRMV_BASE, `${PAGES_BASE}/content`, new MemoryContentCache(), {}, recording);
    const seed: Record<string, unknown> = {};
    const keep = (kind: 'catalog' | 'service' | 'explanation' | 'binding', loaded: { doc: unknown; language: string }, identifier?: string) =>
      (seed[cacheKeyOf({ kind, identifier, language: loaded.language })] = loaded.doc);
    for (const language of CONTENT_LANGUAGES) {
      const catalog = await register.catalog(language, { refresh: true });
      keep('catalog', catalog);
      for (const s of catalog.doc.services) {
        keep('service', await register.service(s.identifier, language, { refresh: true }), s.identifier);
        keep(
          'explanation',
          await register.explanation(s.identifier, language, {
            refresh: true,
          }),
          s.identifier,
        );
        keep('binding', await register.binding(s.identifier, { refresh: true }), s.identifier);
      }
    }
    expect(Object.keys(seed).length).toBeGreaterThan(0);
    await expect(json(sorted(seed))).toMatchFileSnapshot('../../src/infra/content/repository.seed.json');
    await expect(json(sorted(answers))).toMatchFileSnapshot('../fixtures/repository/answers.json');
  }, 300_000);
});
