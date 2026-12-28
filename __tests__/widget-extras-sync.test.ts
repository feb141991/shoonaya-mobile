import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import './helpers/memoryLocalStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { setAppIdentity } from '../lib/appIdentity';
import type { SkyPlace, WidgetExtrasRecord } from '../lib/widgets/cards';
import { syncWidgetExtras, type WidgetExtrasInput } from '../lib/widgets/extrasSync';
import { readOnlyWidgetExtras, readWidgetExtras, writeWidgetExtras } from '../lib/widgets/extrasStore';
import { clearWidgetsOnIdentityChange } from '../lib/widgets/sync';

const DELHI: SkyPlace = { lat: 28.61, lon: 77.21, timezone: 'Asia/Kolkata', city: 'Delhi', source: 'saved' };
const flush = () => new Promise((resolve) => setTimeout(resolve, 20));
const NOW = new Date('2026-12-28T04:00:00Z');

function run(over: Partial<WidgetExtrasInput> = {}) {
  const drawn: (WidgetExtrasRecord | null)[] = [];
  let reads = 0;
  const input: WidgetExtrasInput = {
    timezone: 'Asia/Kolkata', language: 'en', now: NOW,
    dharmVeer: { date: '2026-12-28', name: 'Guru Tegh Bahadur', tagline: 'x' },
    japa: { date: '2026-12-28', done: true, streak: 3 },
    loadPlace: async () => { reads += 1; return DELHI; },
    draw: (record) => { drawn.push(record); },
    ...over,
  };
  return { drawn, reads: () => reads, go: (next: Partial<WidgetExtrasInput> = {}) => syncWidgetExtras({ ...input, ...next }) };
}

describe('widget extras storage and sync', () => {
  beforeEach(async () => {
    setAppIdentity({ kind: 'loading' });
    await AsyncStorage.clear();
    setAppIdentity({ kind: 'authenticated', userId: 'a' });
  });

  it('saves what Home was given with the saved place, and draws it', async () => {
    const t = run();
    await t.go();
    const saved = await readWidgetExtras('a');
    assert.equal(saved?.dharmVeer?.name, 'Guru Tegh Bahadur');
    assert.equal(saved?.japa?.streak, 3);
    assert.equal(saved?.sky?.city, 'Delhi');
    assert.equal(t.drawn.length, 1);
  });

  it('reads the place again only when it is a day old', async () => {
    const t = run();
    await t.go();
    await t.go({ now: new Date(NOW.getTime() + 3_600_000) });
    assert.equal(t.reads(), 1);
    await t.go({ now: new Date(NOW.getTime() + 21 * 3_600_000) });
    assert.equal(t.reads(), 2);
  });

  it('keeps the saved place when reading it fails, and never turns a failure into the reference place', async () => {
    const t = run();
    await t.go();
    await t.go({ now: new Date(NOW.getTime() + 21 * 3_600_000), loadPlace: async () => { throw new Error('boom'); } });
    assert.equal((await readWidgetExtras('a'))?.sky?.city, 'Delhi');
    await AsyncStorage.clear();
    await t.go({ loadPlace: async () => { throw new Error('boom'); } });
    assert.equal((await readWidgetExtras('a'))?.sky, null);
    assert.equal((await readWidgetExtras('a'))?.dharmVeer?.name, 'Guru Tegh Bahadur');
  });

  it('keeps a saved hero and mala when Home has none yet, each with its own date', async () => {
    const t = run();
    await t.go();
    await t.go({ dharmVeer: null, japa: null });
    const saved = await readWidgetExtras('a');
    assert.equal(saved?.dharmVeer?.date, '2026-12-28');
    assert.equal(saved?.japa?.date, '2026-12-28');
  });

  it('saves nothing for a response that arrives after the person signed out', async () => {
    const t = run({
      loadPlace: async () => { setAppIdentity({ kind: 'unauthenticated' }); return DELHI; },
    });
    await t.go();
    assert.equal(await readWidgetExtras('a'), null);
    assert.equal(t.drawn.length, 0);
  });

  it('draws and saves nothing while nobody is signed in', async () => {
    setAppIdentity({ kind: 'unauthenticated' });
    const t = run();
    await t.go();
    assert.deepEqual(await AsyncStorage.getAllKeys(), []);
    assert.equal(t.drawn.length, 0);
  });

  it('empties the widgets at sign-out and when somebody else signs in, not on a restart', async () => {
    const drawn: (WidgetExtrasRecord | null)[] = [];
    const stop = clearWidgetsOnIdentityChange(() => {}, (r) => { drawn.push(r); });
    await run().go();
    setAppIdentity({ kind: 'loading' }); setAppIdentity({ kind: 'authenticated', userId: 'a' }); await flush();
    assert.ok(await readWidgetExtras('a'));
    setAppIdentity({ kind: 'loading' }); setAppIdentity({ kind: 'authenticated', userId: 'b' }); await flush();
    assert.equal(await readWidgetExtras('a'), null);
    assert.deepEqual(drawn, [null]);
    await writeWidgetExtras('b', (await run().go(), { schemaVersion: 1, savedAt: '', timezone: 'UTC', language: 'en', dharmVeer: null, japa: null, sky: null }));
    setAppIdentity({ kind: 'unauthenticated' }); await flush();
    assert.equal(await readWidgetExtras('b'), null);
    stop();
  });

  it('draws nothing in the background when two owners are stored', async () => {
    const empty: WidgetExtrasRecord = { schemaVersion: 1, savedAt: '', timezone: 'UTC', language: 'en', dharmVeer: null, japa: null, sky: null };
    await writeWidgetExtras('a', empty);
    assert.ok(await readOnlyWidgetExtras());
    await writeWidgetExtras('b', empty);
    assert.equal(await readOnlyWidgetExtras(), null);
  });
});
