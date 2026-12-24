import { readFileSync } from 'node:fs';
import path from 'node:path';

import withBuildNumber from '../app.config.js';
import { versionProblems, type VersionInputs } from '../lib/storeRelease';

type ExpoConfig = VersionInputs['appJson'] & {
  ios?: { bundleIdentifier?: unknown };
  android?: { package?: unknown };
};

type EasConfig = { cli?: { appVersionSource?: unknown }; build?: Record<string, any> };

const ROOT = path.join(__dirname, '..');
const readJson = (file: string) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));

const app = readJson('app.json') as { expo?: ExpoConfig };
const eas = readJson('eas.json') as EasConfig;
const expo = app.expo;
const errors: string[] = [];

if (typeof expo?.ios?.bundleIdentifier !== 'string' || !expo.ios.bundleIdentifier.includes('.')) {
  errors.push('app.json expo.ios.bundleIdentifier must be configured.');
}
if (typeof expo?.android?.package !== 'string' || !expo.android.package.includes('.')) {
  errors.push('app.json expo.android.package must be configured.');
}
for (const profile of ['development', 'development-simulator', 'preview', 'production']) {
  if (!eas.build?.[profile]) errors.push(`eas.json is missing the ${profile} build profile.`);
}
errors.push(
  ...versionProblems({
    appJson: expo ?? {},
    resolved: withBuildNumber({ config: structuredClone(expo ?? {}) }),
    buildNumber: readJson('build-number.json').buildNumber,
    packageJson: readJson('package.json'),
    easJson: eas,
  }),
);

if (errors.length) {
  for (const error of errors) console.error(`Build metadata: ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Build metadata valid for Shoonaya ${expo?.version}.`);
}
