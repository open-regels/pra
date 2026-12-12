# Proposal: a service register and explanation content in CPRMV

Status: proposal from the PRA app, December 2026. Based on CPRMV vocabulary 0.4.4
(`rdf/0.4.4/cprmv.ttl`, `cprmv.shacl.ttl`) and the API on `acc` (`serve_api/`).

The PRA app needs more about each service than its decision model: what the service is,
who is responsible, how to reach them, the legal basis, and plain-language explanations of
the outcome in several languages. CPRMV does not publish this yet. Until it does, the app
reads the same information from JSON-LD files in this repository (`content/`), published on
GitHub Pages. This document proposes how CPRMV could publish it, so that switching the app
over becomes a configuration change (`CprmvServiceRegister` in
`src/infra/content/registers.ts` is already built against the endpoints below).

## 1. What CPRMV has today

| Need | In CPRMV 0.4.4 | Notes |
| --- | --- | --- |
| A service | `cpsv:PublicService`, as the range of `cprmv:isOutputOf` | Every DMN publication gets the same hard-coded service (`dmn13operaton2cprmv.xsl`, the Flevoland home battery). |
| Service → decision model | `cprmv:isOutputOf` (RuleSet → PublicService, 1..\*) | The link runs one way only: from the decision model to the service. The XSLT also writes `cpsv:produces` on the service node. |
| A catalogue of services | `cprmv:ServiceCatalog` (a RuleSet whose method has kind `cprmv:ServiceRegister`) | One implementation (`dso-service-register`). Its `get_services_by_organisation` and `get_rulesets_by_service` are stubs. |
| Competent authority | `cpsv:hasCompetentAuthority` (roo), `cpsv:has_competent_authority` (dso), `cprmv:providedBy` (DMN XSLT) | Three spellings. The last two are not defined in any vocabulary. |
| An explanation | `cprmv:Explanation` (a Rule), with `cprmv:explains` pointing at a Rule or RuleSet | No method of kind `cprmv:ExplanationMethod` exists. There is no property for text, language or audience. The shape allows exactly one `explains`, while the definition says "one or multiple". The class's `skos:prefLabel` is `"TestCase"@en`. |
| Contact point, themes, life events | Not in the vocabulary | They appear only in the CPSV-AP part of the overview diagram. |
| Validity | `cprmv:validFrom`, `cprmv:validUntil` (exclusive) on RuleSet | Hard-coded `2026-01-01` for DMN publications. |
| Language | `rdf:langString` allowed on `cprmv:id`, `comment` and `sourcequote` | `_language` is accepted but unused. Every `cprmv:id` is emitted `@nl`. |
| DMN inputs | Not typed | `typeRef`, `itemDefinition` and `inputData` are mapped as generic Rules. Nothing links an input to a data concept. |
| Errors | HTTP 200 with `{"error…": …}` (issue #67) | The app accepts this (section 5). |

## 2. Proposed model

The proposal reuses CPRMV and CPSV-AP terms wherever they exist. Where a term is missing, it
proposes the smallest addition. Every proposed shape is core SHACL: no `sh:sparql`, and no
shape that refers to itself.

### 2.1 The service

A `cpsv:PublicService` gets:

- `dct:identifier`: a stable short id (`pa-prognose-inkomstenbelasting-2026`);
- `dct:title` and `dct:description` as `rdf:langString`, one value per language;
- the competent authority, which is the organisation responsible for the service.
  Use `cv:hasCompetentAuthority` → `cv:PublicOrganisation`. **Choose one namespace:** CPRMV's
  code puts these terms in `cpsv:` (`http://purl.org/vocab/cpsv#`), but CPSV-AP 3.x defines
  them in `cv:` (`http://data.europa.eu/m8g/`). The SHACL already uses `cv:PublicOrganisation`
  once. Retire `cprmv:providedBy` and the snake_case `cpsv:has_competent_authority`.
- `cv:hasContactPoint` → `cv:ContactPoint` (telephone, contact page, opening hours);
- `cv:hasLegalResource` → `eli:LegalResource`, with the wetten.overheid.nl URI of the law
  (BWB id);
- `cv:thematicArea` and `cv:isGroupedBy` (a `cv:Event`, for a life event);
- `cprmv:validFrom` / `cprmv:validUntil`, with CPRMV's exclusive end date;
- the decision model it produces: the existing `cprmv:isOutputOf`, read in reverse. The API
  should also emit `cpsv:produces` from the service, so that a client starting from the
  service needs no reverse lookup.

The DMN XSLT's hard-coded service is replaced by the service the register names for that
decision model. This is the roadmap item "the API properly and always references to a
service … with always the right competent authority".

### 2.2 The catalogue

`cprmv:ServiceCatalog`, published by a method of kind `cprmv:ServiceRegister`, as the
vocabulary already intends. Its parts are the services. The DSO service register remains one
such method. This proposal adds a second, a "published service register" method that reads
services from a maintained source (for now, files like `content/`).

### 2.3 Explanations

An explanation is a set of short texts, each keyed by a code the decision model itself
produces:

- a reason (`PARAMETERS_TE_BEVESTIGEN`);
- a missing data item (`D14`);
- an action (`controleer-loonheffingskorting`);
- a sub-decision (`F06`).

This fits CPRMV's own Rule structure. A `cprmv:Explanation` holds a `cprmv:hasPart` list of
explanation Rules. Each part has `cprmv:id` = the code and `cprmv:definition` = the text,
one `rdf:langString` per language. Proposed changes:

1. Allow `rdf:langString` on `cprmv:definition` for an Explanation, and add a method of kind
   `cprmv:ExplanationMethod` ("published explanation", reading the same source as 2.2).
2. Let `cprmv:explains` take one or more values (match the definition), and fix the
   class's `skos:prefLabel` (`"Explanation"@en`).
3. Templates: a text may name output values, as in `Over de eerste {eersteSchijfGrens} betaalt u
   {tarief1}.` The placeholders resolve through a small value table: output path and format
   (euro, percentage, a code's text). When a value is missing, the text falls back to a
   general version and never shows € 0. The app's `values` object
   (`content/services/*/explanation.*.json`) is the proposed format. In RDF it can travel as
   an `rdf:JSON` literal until the case for modelling it as triples is clear.
4. Every text carries its review status per language. Dutch is the source text (`draft`
   until reviewed for language level B1); the other languages are `machine-translated` until
   someone checks them. The app shows this to the reader.

### 2.4 The binding: My Data → DMN inputs

The app maps the citizen's data onto the DMN's inputs with a declarative binding
(`content/services/*/binding.json`). For example, it says that `persoon.geboortedatum` is
data item D02. The DMN cannot say this today:

- **`pa_prognose_2026`** has no `itemDefinition`s. The D-codes appear only in descriptions
  and in the FEEL that reports missing data.
- **CPRMV** maps every DMN element generically, so `typeRef` and `inputData` are lost.

**Recommendation:**

1. Decision models declare their inputs with `itemDefinition`s and `typeRef`s.
2. They reference a shared data concept per input (a D-code from a published catalogue of
   data items), for example through a `knowledgeSource` or an extension element.
3. CPRMV maps these to `cprmv:Parameter`s with a typed definition, and to `cprmv:isBasedOn`
   for the concept.

The binding then shrinks to the app's own choices: field names, defaults and options.

**Finding.** Two DMN inputs are never read by any decision:

- `persoon.fiscalePartner` (D20);
- `bronnen.bijzondereUitkeringen` (D13).

The binding fills them anyway (`test/rules.test.ts` pins exactly these two). Typed inputs
with concept references would make such gaps visible at publication time.

## 3. Endpoints

These follow CPRMV's existing patterns: query parameters (not the `Accept` header),
`_language`, and `format`.

| Method and path | Returns |
| --- | --- |
| `GET /services?_language=nl&format=pra-jsonld` | The catalogue: one summary per service (section 2.1 without contact points and legal resources). An optional `valid-on=YYYY-MM-DD` limits it to the services valid on that date, with CPRMV's date semantics; the app does not send it and filters on its own reference date. |
| `GET /services/{identifier}?_language=nl&format=pra-jsonld` | One service, complete. |
| `GET /services/{identifier}/explanation?_language=nl&format=pra-jsonld` | The explanation texts and value table for the service's decision model. |
| `GET /services/{identifier}/binding?format=pra-jsonld` | The binding (no language). |
| `GET /raw/DMN1.3_…` (exists) | The DMN document the app evaluates. |

Rules for these endpoints:

- **Format:** `format=pra-jsonld` is compact JSON-LD with a published `@context`. Other
  `format` values give CPRMV's usual serialisations of the same graph.
- **Language:**
  - `_language` selects the language.
  - A language without content gives the source language, and the response says which
    language it gives (the document's `language` key and `Content-Language`).
  - The app falls back to Dutch by itself as well.
- **Caching:** an `ETag` and `Cache-Control: max-age=600`. The app sends `If-None-Match`
  and accepts a 304.
- **Errors:** the app treats a `200` body with a key starting with `error` as an error. Real
  status codes (issue #67) are welcome: a 404 means "not published" to the app.
- **Reference by name:** `{identifier}` is a readable name, not a deployment id. This also
  answers the roadmap item on referencing Operaton rulesets by name.

## 4. Example

The app's own files are the example: `content/services/index.nl.json` (catalogue),
`content/services/pa-prognose-inkomstenbelasting-2026/service.nl.json`, `explanation.nl.json`
and `binding.json`. Every key is mapped in `content/context.jsonld`.

A shortened service:

```json
{
  "@context": "https://open-regels.github.io/pra/content/context.jsonld",
  "id": "https://open-regels.github.io/pra/content/services/pa-prognose-inkomstenbelasting-2026",
  "type": "cpsv:PublicService",
  "identifier": "pa-prognose-inkomstenbelasting-2026",
  "language": "nl",
  "reviewStatus": "draft",
  "title": "Inkomstenbelasting 2026: bijbetalen of terugkrijgen?",
  "competentAuthority": { "name": "Belastingdienst" },
  "validFrom": "2026-01-01",
  "validUntil": "2028-01-01",
  "output": { "type": "cprmv:DecisionModel", "decisionKey": "pa_prognose_2026" },
  "contactPoints": [
    {
      "name": "BelastingTelefoon",
      "telephone": "0800-0543",
      "openingHours": [{ "days": "Maandag tot en met donderdag", "opens": "08:00", "closes": "20:00" }]
    }
  ],
  "legalResources": [{ "title": "Wet inkomstenbelasting 2001", "bwb": "BWBR0011353", "uri": "https://wetten.overheid.nl/BWBR0011353/" }]
}
```

Terms in the `pra:` namespace (`https://open-regels.github.io/pra/vocab#`) are the app's
placeholders where neither CPRMV nor CPSV-AP has a term: `decisionKey`, `reviewStatus`,
`readingTimeMinutes` and the explanation tables. This namespace is not published as a
vocabulary. Each term is a candidate for `cprmv:`, or should give way to an existing term.

The contact facts were checked on belastingdienst.nl on 12 December 2026:

- 0800-0543, Monday to Thursday 08:00–20:00, Friday 08:00–17:00.
- From abroad: +31 555 385 385.

The BWB identifiers of the four laws could not be checked automatically, because
wetten.overheid.nl answers automated requests with a security check. Please confirm them in a
browser.

## 5. Shapes (core SHACL only)

A sketch, to go into `cprmv.shacl.ttl` once the namespace choice of section 2.1 is made:

```turtle
cprmv:PublicServiceShape a sh:NodeShape ;
  sh:targetClass cpsv:PublicService ;
  sh:property [ sh:path dct:identifier ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:string ] ;
  sh:property [ sh:path dct:title ; sh:minCount 1 ; sh:datatype rdf:langString ] ;
  sh:property [ sh:path cv:hasCompetentAuthority ; sh:minCount 1 ; sh:class cv:PublicOrganisation ] ;
  sh:property [ sh:path cv:hasContactPoint ; sh:class cv:ContactPoint ] ;
  sh:property [ sh:path cprmv:validFrom ; sh:maxCount 1 ; sh:datatype xsd:date ] ;
  sh:property [ sh:path cprmv:validUntil ; sh:maxCount 1 ; sh:datatype xsd:date ] .

cprmv:ExplanationShape a sh:NodeShape ;
  sh:targetClass cprmv:Explanation ;
  sh:property [ sh:path cprmv:explains ; sh:minCount 1 ;
                sh:or ( [ sh:class cprmv:Rule ] [ sh:class cprmv:RuleSet ] [ sh:class cpsv:PublicService ] ) ] .

cprmv:ExplanationTextShape a sh:NodeShape ;
  sh:targetObjectsOf cprmv:hasPart ;   # narrowed in practice by the list path, as RuleSetShape does
  sh:property [ sh:path cprmv:definition ;
                sh:or ( [ sh:datatype xsd:string ] [ sh:datatype rdf:langString ] ) ] .
```

A shape cannot check that a template names only values its table defines without SPARQL.
The app checks this itself (`src/domain/content/validate.ts`), and refuses a document that
fails. CPRMV could check it in its build tests rather than in SHACL.

## 6. In the app

- **The port:** `ServiceRegister`, in `src/domain/content/register.ts`.
- **Two implementations** (`src/infra/content/`):
  - `PublishedContentServiceRegister` reads GitHub Pages (`main` at
    `https://open-regels.github.io/pra/content/`, `acc` at `…/pra/acc/content/`).
  - `CprmvServiceRegister` follows this proposal.
- **Sharing:** both share the loading in `document-register.ts`.
- **Loading order:**
  1. the network, when the copy on the device is older than an hour;
  2. otherwise the device's copy;
  3. then the copy bundled in the build (`npm run content:seed`).
- **Checks:** a document that fails its check is refused, and the previous copy stays in use.
- **Updates:** a content change on Pages reaches the app without a new build.

## 7. Open questions for CPRMV

1. Which namespace should the CPSV-AP terms use, `cpsv:` or `cv:` (section 2.1)?
2. Should explanation texts live in CPRMV, or should CPRMV point to a content source that a
   service owner maintains? This proposal assumes CPRMV publishes them, as it publishes rules.
3. Who reviews translations, and how is a review recorded? Per text or per document?
4. Should the binding be published at all once DMN inputs are typed (section 2.4), or does
   it become the app's own configuration?
