/** Export the existing Native roster from the backend-owned canonical catalogue.
 * Adding IDs requires a separate content review; a word count is not source approval.
 */
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
}
const source = option('--source', resolve(root, '../Sanatan Sangam/Shoonaya/src/lib/data/dharm-veer-365-snapshot.json'));
const output = option('--output', root);
const check = args.includes('--check');
const ids = JSON.parse(readFileSync(resolve(root, 'scripts/content/dharm-veer-existing-ids.json'), 'utf8'));
const raw = readFileSync(source);
const roster = JSON.parse(raw.toString('utf8'));
const hash = (value) => createHash('sha256').update(value).digest('hex');
const words = (hero) => ['journey', 'trial', 'teaching', 'moral', 'legacy']
  .map((field) => hero[field] || '').join(' ').trim().split(/\s+/).filter(Boolean).length;
if (!Array.isArray(roster) || new Set(roster.map((hero) => hero.id)).size !== roster.length) {
  throw new Error('Canonical roster must be an array of unique hero IDs');
}
if (new Set(ids).size !== ids.length) throw new Error('Existing-ID manifest contains duplicates');
const byId = new Map(roster.map((hero) => [hero.id, hero]));
const selected = ids.map((id) => {
  const hero = byId.get(id);
  if (!hero) throw new Error(`Missing existing hero: ${id}`);
  if (words(hero) < 500) throw new Error(`Incomplete narrative: ${id}`);
  if (!['hindu', 'sikh', 'buddhist', 'jain'].includes(hero.tradition)) throw new Error(`Unsupported tradition: ${id}`);
  return hero;
});
const files = { 'lib/data/dharm-veer/order.json': JSON.stringify(ids) + '\n' };
for (const tradition of ['hindu', 'sikh', 'buddhist', 'jain']) {
  const text = JSON.stringify(selected.filter((hero) => hero.tradition === tradition)) + '\n';
  if (Buffer.byteLength(text) > 500_000) throw new Error(`Offline ${tradition} snapshot exceeds the asset limit`);
  files[`lib/data/dharm-veer/${tradition}.json`] = text;
}
const report = {
  schemaVersion: 1,
  source: 'src/lib/data/dharm-veer-365-snapshot.json (backend repository)',
  sourceSha256: hash(raw),
  policy: 'Existing Native IDs only; >=500 narrative words. No new source or council approval is implied.',
  activeIds: ids,
  files: Object.fromEntries(Object.entries(files).map(([name, text]) => [name, hash(text)])),
  withheld: roster.filter((hero) => !ids.includes(hero.id)).map((hero) => ({
    id: hero.id, narrativeWords: words(hero), reason: 'Outside existing Native roster; content review required',
  })),
};
files['scripts/content/dharm-veer-offline-manifest.json'] = JSON.stringify(report, null, 2) + '\n';
for (const [name, text] of Object.entries(files)) {
  const target = resolve(output, name);
  if (check) {
    if (readFileSync(target, 'utf8') !== text) throw new Error(`Stale generated file: ${name}`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
}
process.stdout.write(`${check ? 'Verified' : 'Generated'} ${selected.length} existing heroes; ${report.withheld.length} withheld for review.\n`);
