// The service register as the service model repository holds it (open-regels/service-repository),
// read through the CPRMV API (plan §6, phase 8 of the CPSV editor, batch 7b). The editor
// publishes each service there as a package: its CPSV-AP description, and the PRA's own files
// (explanations, Q&A models, the binding), which CPRMV serves as rulesets of the service.
//
// A document of the register is made of several answers:
//   catalog      /services?register=git-service-repository: the services; for each, its catalog
//                version's view (/rules/{catalog},{service}, JSON-LD), which describes it
//   service      that description, the explanation's field labels, and the organisation's name
//                from ROO (/organisations)
//   explanation  /raw/{description},{EXPL_…-{language}_…}: the file as the editor wrote it
//   binding      /raw/{description},{BIND_…}
// Only services the PRA can show are listed: execution has a PRA channel and follows a binding
// and an explanation. Themes and life events stay on GitHub Pages (PublishedContentServiceRegister).
//
// Offline, the build's copy is used: repository.seed.json, the documents this register made
// when they were last recorded (npm run content:record), as the seed keys them.

import { contentLanguage, SOURCE_LANGUAGE } from '@/domain/content/register';
import type { ContactPoint, ExplanationDocument, LegalResource, ServiceBinding, ServiceCatalog, ServiceDocument, ServiceSummary } from '@/domain/content/types';

import { safeFetch } from '../http';
import { cacheKeyOf, DocumentRegister, NotPublished, type ContentCache, type DocRef, type Fetcher, type Retrieved, type Seed } from './document-register';
import { Graph, inLanguage, type JsonLdNode, NS } from './jsonld';
import TOP from './top-broader.json';

export const REPOSITORY_REGISTER = 'git-service-repository';

/** A recorded answer of the CPRMV API: its status and its body (JSON). */
export type Recording = Record<string, { status: number; body: unknown }>;

/** A fetcher that answers from a recording, and fails for what it does not hold. */
export const recordedFetcher =
  (recording: Recording): Fetcher =>
  async (url) => {
    const r = recording[url];
    if (!r) throw new Error(`not recorded: ${url}`);
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };

/** What the register knows of one service, from its catalog version's view. */
export type RepositoryService = {
  iri: string;
  identifier: string;
  rulesPath: string;
  description: string;
  title: Record<string, string>;
  text: Record<string, string>;
  authority: string;
  thematicAreas: string[];
  lifeEvents: string[];
  legalResources: string[];
  /** The rulesets execution follows, by id. */
  followed: string[];
  pra: boolean;
  contactPoints: (language: string) => ContactPoint[];
};

const RULES = 'https://cprmv.open-regels.nl/rules/';

const TOP_BASE = 'https://identifier.overheid.nl/tooi/def/thes/top/';
const TOP_BROADER: Record<string, string> = TOP.broader;
/**
 * A service's themes as the PRA lists them: its top TOP concepts. The editor offers TOP's
 * narrower concepts too (belasting under overheidsfinanciën); the PRA shows the 16 top ones.
 */
export const topThemes = (iris: string[]) => [
  ...new Set(
    iris.map((iri) => (iri.startsWith(TOP_BASE) && TOP_BROADER[iri.slice(TOP_BASE.length)] ? TOP_BASE + TOP_BROADER[iri.slice(TOP_BASE.length)] : iri)),
  ),
];
const ruleId = (iri: string) => (iri.startsWith(RULES) ? iri.slice(RULES.length) : iri);

/** An explanation's language, from its id: EXPL_{service}-{language}_{organisation}_{date}_{n}. */
export const explanationLanguage = (id: string) => /^EXPL_.+-([a-z]{2,3})_[^_]+_\d{4}-\d{2}-\d{2}_\d+$/.exec(id)?.[1];

/** The service a catalog version's view describes, as the register reads it. */
export function readService(doc: unknown, rulesPath: string): RepositoryService | null {
  const g = Graph.of(doc);
  const catalog = g.ofType(`${NS.cprmv}ServiceCatalog`)[0];
  const description = g.nodesOf(catalog, `${NS.cprmvp}hasServiceDescription`)[0];
  const service = g.nodesOf(description, `${NS.cprmvp}describes`)[0];
  if (!catalog || !description || !service?.['@id']) return null;
  const parts = g.nodesOf(service, `${NS.dct}hasPart`);
  const process = (concept: string) => parts.filter((p) => g.iris(p, `${NS.dct}type`).includes(`${NS.cprmvp}${concept}`));
  const execution = process('ExecutionProcess');
  const support = process('SupportProcess');
  const channels = (ps: JsonLdNode[]) => ps.flatMap((p) => g.nodesOf(p, `${NS.cv}hasChannel`));
  return {
    iri: service['@id'],
    identifier: g.text(service, `${NS.cprmv}id`) ?? rulesPath.split(',').at(-1) ?? '',
    rulesPath,
    description: g.text(description, `${NS.dct}identifier`) ?? '',
    title: g.texts(service, `${NS.dct}title`),
    text: g.texts(service, `${NS.dct}description`),
    authority: g.iris(service, `${NS.cv}hasCompetentAuthority`)[0] ?? '',
    thematicAreas: topThemes(g.iris(service, `${NS.cv}thematicArea`)),
    lifeEvents: g.iris(service, `${NS.cv}isGroupedBy`),
    legalResources: g.iris(service, `${NS.cv}hasLegalResource`),
    // cprmvp:follows, as the editor writes it (a ruleset is no cpsv:Rule in CPRMV 0.4.4), or cpsv:follows
    followed: [...new Set(execution.flatMap((p) => [...g.iris(p, `${NS.cprmvp}follows`), ...g.iris(p, `${NS.cpsv}follows`)]).map(ruleId))],
    pra: channels(execution).some((c) => g.iris(c, `${NS.cprmvp}channelType`).includes(`${NS.cprmvp}PraChannel`)),
    contactPoints: (language) =>
      channels(support).flatMap((channel) =>
        // a channel's contact point is cprmvp:contactPoint as the editor writes it (D5), or cv:contactPoint
        [...g.nodesOf(channel, `${NS.cprmvp}contactPoint`), ...g.nodesOf(channel, `${NS.cv}contactPoint`)].map((cp) => {
          const hours = g.nodesOf(cp, `${NS.cv}openingHours`).map((h) => inLanguage(g.texts(h, `${NS.dct}description`), language));
          const point: ContactPoint = {
            name: inLanguage(g.texts(channel, `${NS.dct}description`), language) ?? g.text(channel, `${NS.dct}identifier`) ?? '',
          };
          const telephone = g.text(cp, `${NS.cv}telephone`);
          const page = g.iris(cp, `${NS.cv}contactPage`)[0];
          if (telephone) point.telephone = telephone;
          if (page) point.contactPage = page;
          if (hours.some(Boolean)) point.description = hours.filter(Boolean).join('; ');
          return point;
        }),
      ),
  };
}

/** The binding and the explanations a service's execution follows. */
const bindingOf = (s: RepositoryService) => s.followed.find((id) => id.startsWith('BIND_'));
const explanationOf = (s: RepositoryService, language: string) => s.followed.find((id) => id.startsWith('EXPL_') && explanationLanguage(id) === language);
const showable = (s: RepositoryService) => s.pra && !!bindingOf(s) && s.followed.some((id) => id.startsWith('EXPL_'));

/** A law the service follows: its id in the official collection, and where to read it. */
function legalResources(s: RepositoryService): LegalResource[] {
  const ids = s.followed.filter((id) => /^(BWBR|CVDR)\d+/.test(id)).map((id) => id.split('_')[0]);
  const all = new Set([...ids, ...s.legalResources.map((uri) => /(BWBR\d+|CVDR\d+)/.exec(uri)?.[1]).filter((x): x is string => !!x)]);
  return [...all].map((identifier) => {
    // The law itself, not the version in force on a date: an explanation links its articles under it.
    const uri = identifier.startsWith('BWBR') ? `https://wetten.overheid.nl/${identifier}/` : `https://lokaleregelgeving.overheid.nl/${identifier}/`;
    // The CPRMV API gives a law no title yet: its identifier stands in for it.
    return { title: identifier, identifier, uri };
  });
}

/** The service register of the service model repository, through the CPRMV API. */
export class RepositoryServiceRegister extends DocumentRegister {
  // A catalogue takes a dozen answers from CPRMV: the app starts from its copy.
  protected readonly copyFirst = true;
  private memo = new Map<string, { at: number; answer: Promise<unknown> }>();

  constructor(
    private readonly base: string,
    /** Where themes and life events are published (GitHub Pages). */
    private readonly pagesBase: string,
    cache: ContentCache,
    /** The build's copy: the themes and life events, and the repository's documents. */
    seed: Seed,
    fetcher: Fetcher = safeFetch,
    private readonly now: () => number = Date.now,
  ) {
    super(fetcher, cache, seed, now);
  }

  protected urlOf({ kind, language }: DocRef): string {
    if (kind === 'themes') return `${this.pagesBase}/themes/index.${language}.json`;
    if (kind === 'lifeEvents') return `${this.pagesBase}/life-events/index.${language}.json`;
    return `${this.base}/services?register=${REPOSITORY_REGISTER}`;
  }

  protected async retrieve(ref: DocRef, etag?: string): Promise<Retrieved> {
    if (ref.kind === 'themes' || ref.kind === 'lifeEvents') return super.retrieve(ref, etag);
    return {
      doc: await this.compose(ref, (url) => this.answer(url, this.fetcher)),
    };
  }

  /** An answer, asked once a minute at most: a catalog and its services share their answers. */
  private answer(url: string, fetcher: Fetcher): Promise<unknown> {
    const hit = this.memo.get(url);
    if (hit && this.now() - hit.at < 60_000) return hit.answer;
    const answer = answerOf(url, fetcher);
    this.memo.set(url, { at: this.now(), answer });
    answer.catch(() => this.memo.delete(url));
    return answer;
  }

  private async compose(ref: DocRef, ask: (url: string) => Promise<unknown>): Promise<unknown> {
    const language = contentLanguage(ref.language ?? SOURCE_LANGUAGE);
    if (ref.kind === 'catalog') return this.catalogOf(ask, language);
    const s = await this.serviceByIdentifier(ask, ref.identifier ?? '');
    if (ref.kind === 'binding') return this.raw(ask, s, bindingOf(s));
    if (ref.kind === 'explanation') return this.raw(ask, s, explanationOf(s, language));
    if (ref.kind === 'service') return this.serviceDocument(ask, s, language);
    throw new Error(`the repository register has no ${cacheKeyOf(ref)}`);
  }

  /** The services the repository lists, each as its catalog version describes it. */
  private async services(ask: (url: string) => Promise<unknown>): Promise<RepositoryService[]> {
    const listed: { rules: string }[] = [];
    let next: string | null = `/services?register=${REPOSITORY_REGISTER}&page_size=100`;
    while (next) {
      const page = (await ask(`${this.base}${next}`)) as {
        items?: { rules: string }[];
        next?: string | null;
      };
      listed.push(...(page.items ?? []));
      next = page.next ?? null;
    }
    const read = await Promise.all(
      listed
        .filter((i) => typeof i.rules === 'string')
        .map(async (i) => {
          try {
            return readService(await ask(`${this.base}${i.rules}?format=json-ld`), i.rules);
          } catch {
            return null; // a service CPRMV cannot describe is left out
          }
        }),
    );
    return read.filter((s): s is RepositoryService => !!s && showable(s));
  }

  private async serviceByIdentifier(ask: (url: string) => Promise<unknown>, identifier: string): Promise<RepositoryService> {
    const s = (await this.services(ask)).find((x) => x.identifier === identifier);
    if (!s) throw new NotPublished();
    return s;
  }

  /** A file of the service's package, as the editor wrote it. */
  private async raw(ask: (url: string) => Promise<unknown>, s: RepositoryService, id: string | undefined): Promise<unknown> {
    if (!id) throw new NotPublished();
    return ask(`${this.base}/raw/${encodeURIComponent(s.description)},${encodeURIComponent(id)}`);
  }

  /** The organisation's name in ROO, else its code. */
  private async organisationName(ask: (url: string) => Promise<unknown>, iri: string): Promise<string> {
    try {
      const answer = (await ask(`${this.base}/organisations?register=roo-catalogus&id=${encodeURIComponent(iri)}`)) as { items?: { name?: string }[] };
      const name = answer.items?.[0]?.name;
      if (name) return name;
    } catch {
      // the code stands in for it
    }
    return iri.split('/').filter(Boolean).at(-1) ?? iri;
  }

  private async summary(ask: (url: string) => Promise<unknown>, s: RepositoryService, language: string): Promise<ServiceSummary> {
    const [binding, name] = await Promise.all([this.raw(ask, s, bindingOf(s)) as Promise<ServiceBinding>, this.organisationName(ask, s.authority)]);
    const authority = { id: s.authority, name };
    return {
      id: s.iri,
      identifier: s.identifier,
      title: inLanguage(s.title, language) ?? s.identifier,
      description: inLanguage(s.text, language) ?? '',
      competentAuthority: authority,
      // Who publishes these texts: the competent authority, which publishes the description.
      publisher: authority,
      // No validFrom: the repository gives a service no period. The catalog version's validFrom
      // says from when this description holds, not when the service applies, and an example
      // profile's data is as of an earlier day (DEMO_AS_OF), on which the service must apply.
      thematicAreas: s.thematicAreas,
      lifeEvents: s.lifeEvents,
      output: { type: 'cprmv:DecisionModel', decisionKey: binding.decisionKey },
    };
  }

  private async catalogOf(ask: (url: string) => Promise<unknown>, language: string): Promise<ServiceCatalog> {
    const services = await this.services(ask);
    const summaries = await Promise.all(services.map((s) => this.summary(ask, s, language).catch(() => null)));
    return {
      language,
      reviewStatus: language === SOURCE_LANGUAGE ? 'draft' : 'machine-translated',
      services: summaries.filter((x): x is ServiceSummary => !!x),
    };
  }

  private async serviceDocument(ask: (url: string) => Promise<unknown>, s: RepositoryService, language: string): Promise<ServiceDocument> {
    const explanation = explanationOf(s, language) ?? explanationOf(s, SOURCE_LANGUAGE);
    const [summary, expl] = await Promise.all([
      this.summary(ask, s, language),
      explanation
        ? (
            this.raw(ask, s, explanation) as Promise<
              Partial<ExplanationDocument> & {
                fields?: ServiceDocument['fields'];
              }
            >
          ).catch(() => null)
        : null,
    ]);
    const doc: ServiceDocument = {
      ...summary,
      language,
      reviewStatus: expl?.reviewStatus ?? (language === SOURCE_LANGUAGE ? 'draft' : 'machine-translated'),
      contactPoints: s.contactPoints(language),
      legalResources: legalResources(s),
    };
    if (expl?.fields) doc.fields = expl.fields;
    return doc;
  }
}

/** One answer of the CPRMV API as JSON; a 404 is a document it does not have. */
async function answerOf(url: string, fetcher: Fetcher): Promise<unknown> {
  const res = await fetcher(url, {
    headers: { Accept: 'application/json, application/ld+json' },
  });
  if (res.status === 404) throw new NotPublished();
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}
