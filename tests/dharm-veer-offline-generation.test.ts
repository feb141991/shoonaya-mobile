import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { DHARM_VEERS } from '../lib/dharm-veer';
import manifest from '../scripts/content/dharm-veer-offline-manifest.json';

const root = resolve(__dirname, '..');
const script = join(root, 'scripts/content/sync-dharm-veer-offline.mjs');

describe('Dharm Veer offline snapshot publication boundary', () => {
  it('preserves existing IDs and order, with no draft expansion', () => {
    assert.deepEqual(DHARM_VEERS.map((hero) => hero.id), manifest.activeIds);
    const active = new Set(manifest.activeIds);
    assert.equal(active.size, 76);
    assert.equal(manifest.withheld.length, 289);
    assert.ok(manifest.withheld.every((entry) => !active.has(entry.id)));
  });

  it('pins every generated file to its manifest hash', () => {
    for (const [name, sha] of Object.entries(manifest.files)) {
      assert.equal(createHash('sha256').update(readFileSync(join(root, name))).digest('hex'), sha);
    }
  });

  it('regenerates all existing heroes and rejects incomplete or missing active entries', () => {
    const folder = mkdtempSync(join(tmpdir(), 'dharm-offline-'));
    try {
      const source = join(folder, 'source.json');
      const draft = { ...DHARM_VEERS[0], id: 'pending-example', journey: 'Not reviewed' };
      const run = (roster: typeof DHARM_VEERS) => {
        writeFileSync(source, JSON.stringify(roster));
        return spawnSync(process.execPath, [script, '--source', source, '--output', folder], { encoding: 'utf8' });
      };
      assert.equal(run([...DHARM_VEERS, draft]).status, 0);
      const report = JSON.parse(readFileSync(join(folder, 'scripts/content/dharm-veer-offline-manifest.json'), 'utf8'));
      assert.deepEqual(report.activeIds, manifest.activeIds);
      assert.equal(report.withheld[0].id, 'pending-example');
      execFileSync(process.execPath, [script, '--source', source, '--output', folder, '--check']);
      const short = DHARM_VEERS.map((hero, index) => index === 0
        ? { ...hero, journey: '', trial: '', teaching: '', moral: '', legacy: '' } : hero);
      assert.notEqual(run(short).status, 0);
      assert.notEqual(run(DHARM_VEERS.slice(1)).status, 0);
      assert.notEqual(run([...DHARM_VEERS, DHARM_VEERS[0]]).status, 0);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
