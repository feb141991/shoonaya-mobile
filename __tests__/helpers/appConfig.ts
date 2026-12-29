import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** app.json parsed, for tests that pin what the app registers (configuration, not source text). */
export const appJson = JSON.parse(readFileSync(join(__dirname, '..', '..', 'app.json'), 'utf8')) as { expo: { plugins: unknown[] } };
export const pluginOptions = (name: string) => {
  const entry = appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === name) as [string, any] | undefined;
  return entry?.[1];
};
