// ⚠ STOPGAP for the web demo only (plan phase 9); see src/infra/rules/pages-dmn-stopgap.ts.
//
// Publishes a copy of each DMN the content binds, for the web demo to read while the CPRMV
// API does not allow browser requests. The app's own route to the rules is the CPRMV API;
// remove this script and its step in .github/workflows/pages.yml once CPRMV allows them.
//
// Usage: node scripts/web-demo-rules.mjs <content dir> <output dir>
// Writes <output dir>/<decisionKey>.json: { decisionKey, version, xml, fetchedAt }.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OPERATON = 'https://operaton.open-regels.nl/engine-rest';
const [contentDir, outDir] = process.argv.slice(2);
if (!contentDir || !outDir) {
  console.error('usage: node scripts/web-demo-rules.mjs <content dir> <output dir>');
  process.exit(2);
}

async function json(path) {
  const r = await fetch(OPERATON + path, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Operaton ${path}: HTTP ${r.status}`);
  return r.json();
}

const services = join(contentDir, 'services');
const keys = new Set();
for (const d of readdirSync(services, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  const binding = JSON.parse(readFileSync(join(services, d.name, 'binding.json'), 'utf8'));
  if (binding.decisionKey) keys.add(binding.decisionKey);
}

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
