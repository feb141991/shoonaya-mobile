import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { it } from 'node:test';

const ROOT = new URL('..', import.meta.url).pathname;

/** Metro tries every platform for `.ts` before it looks at `.tsx`, so `x.ts` hides `x.ios.tsx` on the iPhone. */
function hiddenPlatformFiles(files: string[]): string[] {
  const all = new Set(files);
  return files.filter((file) => {
    const match = /^(.*)\.(?:ios|android|native)\.(tsx?)$/.exec(basename(file));
    if (!match) return false;
    const other = match[2] === 'ts' ? 'tsx' : 'ts';
    return all.has(join(dirname(file), `${match[1]}.${other}`));
  });
}

it('a platform file has the same ending as the shared file it replaces', () => {
  assert.deepEqual(hiddenPlatformFiles(['lib/a.ts', 'lib/a.ios.tsx', 'lib/b.tsx', 'lib/b.ios.tsx']), ['lib/a.ios.tsx']);
  const files = ['app', 'components', 'hooks', 'lib'].flatMap((folder) =>
    readdirSync(join(ROOT, folder), { recursive: true }).map((file) => join(folder, String(file))));
  assert.deepEqual(hiddenPlatformFiles(files), []);
});
