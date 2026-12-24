import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name: string) => JSON.parse(readFileSync(join(__dirname, '..', name), 'utf8'));

/** An app built with the iOS 27 SDK (Xcode 27) and no scene life cycle does not launch (AGENTS.md section 58). */
test('a build profile on Xcode 27 comes with scene support', () => {
  const profiles = read('eas.json').build as Record<string, { ios?: { image?: string } }>;
  const onXcode27 = Object.values(profiles).filter((p) => p.ios?.image?.includes('xcode-27'));
  assert.equal(onXcode27.length, Object.keys(profiles).length, 'every profile builds with Xcode 27');

  const plugin = (read('app.json').expo.plugins as unknown[]).find(
    (p): p is [string, { ios?: { enableSceneSupport?: boolean } }] => Array.isArray(p) && p[0] === 'expo-build-properties',
  );
  assert.equal(plugin?.[1].ios?.enableSceneSupport, true);

  // The option does nothing before 57.0.23; SDK 58 and later have scene support built in.
  const [major, , patch] = String(read('package.json').dependencies.expo).replace(/^[~^]/, '').split('.').map(Number);
  assert.ok(major > 57 || patch >= 23, `expo ${major}.0.${patch} has no scene support`);
});
