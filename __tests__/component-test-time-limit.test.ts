import test from 'node:test';
import assert from 'node:assert/strict';

import config from '../jest.config.js';

// On 2026-12-24 a release dry run refused because 5 of 412 screen tests passed Jest's default 5 seconds on a busy
// machine; all of them passed with a longer limit (AGENTS.md section 37).
test('a screen test may take 30 seconds, so a busy machine cannot block a release', () => {
  const limitMs = (config as { testTimeout?: number }).testTimeout ?? 5_000;
  assert.ok(limitMs >= 30_000, `the screen-test limit is ${limitMs} ms`);
});
