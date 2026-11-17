import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const screen = fs.readFileSync(path.join(process.cwd(), 'app/kul.tsx'), 'utf8');
// The snapshot loader (cache raced against the API, stale flag, error text) and the stale banner were split out of the
// screen (AGENTS.md section 32); the assertions below read the file that now holds each piece, with the same patterns.
const syncHook = fs.readFileSync(path.join(process.cwd(), 'hooks/useKulSnapshotSync.ts'), 'utf8');
const staleBanner = fs.readFileSync(path.join(process.cwd(), 'components/kul/KulStaleBanner.tsx'), 'utf8');
const cache = fs.readFileSync(path.join(process.cwd(), 'lib/kulSnapshotCache.ts'), 'utf8');
const cachePolicy = fs.readFileSync(path.join(process.cwd(), 'lib/kulSnapshotCachePolicy.ts'), 'utf8');
const rootLayout = fs.readFileSync(path.join(process.cwd(), 'app/_layout.tsx'), 'utf8');

test('KUL renders exact-owner disk cache while the API revalidates, then writes the fresh response through', () => {
  assert.match(syncHook, /readKulSnapshotCache\(userId\)/);
  assert.match(syncHook, /fetchKulSnapshot\(userId\)/);
  assert.match(syncHook, /void writeKulSnapshotCache\(next\)/);
  assert.match(syncHook, /snapshotRef\.current\) return/);
  assert.match(syncHook, /setSnapshotIsStale\(true\)/);
});

test('KUL stale views disclose date/message staleness and block mutations until revalidated', () => {
  // Both the loader's error line and the banner must say it.
  for (const piece of [syncHook, staleBanner]) assert.match(piece, /date calculations may be out of date/i);
  assert.match(screen, /if \(snapshotIsStale\)/);
  assert.match(screen, /Refresh your family circle/);
  for (const piece of [screen, syncHook]) assert.doesNotMatch(piece, /setError\(\s*loadError\.message/);
});

test('KUL cache encrypts private snapshots, binds ciphertext to its owner, and excludes invite codes', () => {
  assert.match(cache, /aesEncryptAsync/);
  assert.match(cache, /aesDecryptAsync/);
  assert.match(cache, /additionalData\(userId\)/);
  assert.match(cache, /removeKulInviteCodeFromCachedSnapshot/);
  assert.match(cachePolicy, /KUL_SNAPSHOT_CACHE_MAX_AGE_MS/);
});

test('root auth lifecycle purges KUL snapshots on sign-out and account switch', () => {
  const purgeCount = (rootLayout.match(/clearAllKulSnapshotCaches\(\)/g) ?? []).length;
  assert.ok(purgeCount >= 4, `expected all root sign-out/switch cleanup paths, found ${purgeCount}`);
});
