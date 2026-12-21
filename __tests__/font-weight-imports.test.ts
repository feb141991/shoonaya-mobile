import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { ESLint } from 'eslint';

const ROOT = join(__dirname, '..');

// A font family's index requires every weight, and Metro packs each required file into the build. On 2026-12-22 the
// app loaded 9 weights and shipped 38 (AGENTS.md section 39). The project's own lint config is what refuses it.
describe('a font weight is imported from its own path', () => {
  const eslint = new ESLint({ cwd: ROOT });
  const refused = async (code: string) => {
    const [result] = await eslint.lintText(code, { filePath: join(ROOT, 'lib/sample.ts') });
    return result.messages.filter((m) => m.ruleId === 'no-restricted-imports').length;
  };

  it('refuses a family index, however it is imported', async () => {
    assert.equal(await refused("import { Inter_400Regular } from '@expo-google-fonts/inter';\nexport const a = Inter_400Regular;\n"), 1);
    assert.equal(await refused("import * as Mukta from '@expo-google-fonts/mukta';\nexport const a = Mukta;\n"), 1);
    assert.equal(await refused("export { Kalam_400Regular } from '@expo-google-fonts/kalam';\n"), 1);
  });

  it('allows one weight', async () => {
    assert.equal(await refused("import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';\nexport const a = Inter_400Regular;\n"), 0);
  });
});
