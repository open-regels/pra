// ⚠ STOPGAP for the web demo only (plan phase 9); see src/infra/rules/pages-dmn-stopgap.ts.
//
// Publishes a copy of each DMN the services bind (their bindings as the build holds them), for the web demo to read while the CPRMV
// API does not allow browser requests. The app's own route to the rules is the CPRMV API;
// remove this script and its step in .github/workflows/pages.yml once CPRMV allows them.
//
// Usage: node scripts/web-demo-rules.mjs <repository seed> <output dir>
//   <repository seed>: src/infra/content/repository.seed.json
// Writes <output dir>/<decisionKey>.json: { decisionKey, version, xml, fetchedAt }.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OPERATON = 'https://operaton.open-regels.nl/engine-rest';
const [seedFile, outDir] = process.argv.slice(2);
if (!seedFile || !outDir) {
  console.error('usage: node scripts/web-demo-rules.mjs <repository seed> <output dir>');
  process.exit(2);
}

async function json(path) {
  const r = await fetch(OPERATON + path, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Operaton ${path}: HTTP ${r.status}`);
  return r.json();
}

const seed = JSON.parse(readFileSync(seedFile, 'utf8'));
const keys = new Set();
for (const [path, doc] of Object.entries(seed)) if (/^services\/[^/]+\/binding\.json$/.test(path) && doc.decisionKey) keys.add(doc.decisionKey);
if (keys.size === 0) throw new Error(`${seedFile}: no bindings`);

mkdirSync(outDir, { recursive: true });
for (const key of [...keys].sort()) {
  const [def] = await json(`/decision-definition?key=${encodeURIComponent(key)}&latestVersion=true`);
  if (!def) throw new Error(`Operaton has no decision definition "${key}"`);
  const { dmnXml } = await json(`/decision-definition/${encodeURIComponent(def.id)}/xml`);
  if (!/<(\w+:)?definitions[\s>]/.test(dmnXml.slice(0, 2000))) throw new Error(`${key}: not a DMN document`);
  const copy = { decisionKey: key, version: def.version, xml: dmnXml, fetchedAt: new Date().toISOString() };
  writeFileSync(join(outDir, `${key}.json`), JSON.stringify(copy));
  console.log(`web-demo-rules: ${key} version ${def.version} (${dmnXml.length} characters)`);
}
