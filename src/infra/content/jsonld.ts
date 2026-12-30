// Reading the CPRMV API's expanded JSON-LD (format=json-ld): a list of nodes, each with its
// `@id`, its `@type`s, and per property IRI a list of values: `{ "@id" }` for a node or an
// IRI, `{ "@value", "@language"? }` for a literal. Only what the service register needs.

export type JsonLdValue = {
  '@id'?: string;
  '@value'?: unknown;
  '@language'?: string;
  '@list'?: JsonLdValue[];
};
export type JsonLdNode = { '@id'?: string; '@type'?: string[] } & Record<string, unknown>;

export const NS = {
  cprmv: 'https://standaarden.open-regels.nl/standards/cprmv/0.4.4#',
  cprmvp: 'https://standaarden.open-regels.nl/standards/cprmv/proposed#',
  cpsv: 'http://purl.org/vocab/cpsv#',
  cv: 'http://data.europa.eu/m8g/',
  dct: 'http://purl.org/dc/terms/',
  foaf: 'http://xmlns.com/foaf/0.1/',
  skos: 'http://www.w3.org/2004/02/skos/core#',
} as const;

/** A graph by node id, with what is asked of it. */
export class Graph {
  private readonly byId = new Map<string, JsonLdNode>();

  constructor(readonly nodes: JsonLdNode[]) {
    for (const n of nodes) if (n['@id']) this.byId.set(n['@id'], n);
  }

  static of(doc: unknown): Graph {
    const nodes = Array.isArray(doc)
      ? doc
      : doc && typeof doc === 'object' && Array.isArray((doc as { '@graph'?: unknown })['@graph'])
        ? (doc as { '@graph': unknown[] })['@graph']
        : [];
    return new Graph(nodes.filter((n): n is JsonLdNode => !!n && typeof n === 'object'));
  }

  node(id: string | undefined): JsonLdNode | undefined {
    return id ? this.byId.get(id) : undefined;
  }

  /** The nodes of a type. */
  ofType(type: string): JsonLdNode[] {
    return this.nodes.filter((n) => n['@type']?.includes(type));
  }

  /** A property's values, with any RDF list unfolded. */
  values(n: JsonLdNode | undefined, property: string): JsonLdValue[] {
    const raw = n?.[property];
    const list = Array.isArray(raw) ? (raw as JsonLdValue[]) : [];
    return list.flatMap((v) => (v && typeof v === 'object' && Array.isArray(v['@list']) ? v['@list'] : [v]));
  }

  /** The IRIs a property names. */
  iris(n: JsonLdNode | undefined, property: string): string[] {
    return this.values(n, property)
      .map((v) => v['@id'])
      .filter((id): id is string => typeof id === 'string');
  }

  /** The nodes a property names, as far as the graph describes them. */
  nodesOf(n: JsonLdNode | undefined, property: string): JsonLdNode[] {
    return this.iris(n, property)
      .map((id) => this.node(id))
      .filter((x): x is JsonLdNode => !!x);
  }

  /** The first literal of a property, as text. */
  text(n: JsonLdNode | undefined, property: string): string | undefined {
    const v = this.values(n, property).find((x) => x['@value'] !== undefined);
    return v === undefined ? undefined : String(v['@value']);
  }

  /** A property's literals by language; an untagged one counts as `untagged`. */
  texts(n: JsonLdNode | undefined, property: string, untagged = 'nl'): Record<string, string> {
    const out: Record<string, string> = {};
    for (const v of this.values(n, property)) if (v['@value'] !== undefined) out[v['@language'] ?? untagged] ??= String(v['@value']);
    return out;
  }
}

/** A text in a language, else in Dutch, else in any language it has. */
export function inLanguage(texts: Record<string, string>, language: string): string | undefined {
  return texts[language] ?? texts.nl ?? Object.values(texts)[0];
}
