/**
 * One version and one build number for both apps (AGENTS.md section 56).
 *
 * The rules shared by the build-metadata check, the release command (scripts/release-store.ts) and the guard test.
 * No React Native or Expo imports, so it runs under the plain `tsx` runner.
 */

/** Above every number already uploaded (Android 54, iOS 45 on 2026-12-24). */
export const MIN_BUILD_NUMBER = 100;

export const RELEASE_COMMAND = 'npm run release:store';

type PlatformConfig = { version?: unknown; runtimeVersion?: unknown };

type ExpoConfig = {
  version?: unknown;
  ios?: PlatformConfig & { buildNumber?: unknown };
  android?: PlatformConfig & { versionCode?: unknown };
};

type EasProfile = { autoIncrement?: unknown; ios?: { autoIncrement?: unknown }; android?: { autoIncrement?: unknown } };

export type VersionInputs = {
  /** `expo` in app.json, before app.config.js adds the number. */
  appJson: ExpoConfig;
  /** What Expo builds with: app.json run through app.config.js. */
  resolved: ExpoConfig;
  /** `buildNumber` in build-number.json. */
  buildNumber: unknown;
  packageJson: { version?: unknown; scripts?: Record<string, string> };
  easJson: { cli?: { appVersionSource?: unknown }; build?: Record<string, EasProfile> };
};

/** Why the two apps could end up with different, reused or unrecorded numbers. Empty when they cannot. */
export function versionProblems({ appJson, resolved, buildNumber, packageJson, easJson }: VersionInputs): string[] {
  const problems: string[] = [];
  const version = appJson.version;

  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    problems.push('app.json expo.version must be three numbers, such as 1.1.0.');
  }
  if (packageJson.version !== version) {
    problems.push(`package.json version (${String(packageJson.version)}) must equal app.json expo.version (${String(version)}).`);
  }
  if (typeof buildNumber !== 'number' || !Number.isSafeInteger(buildNumber) || buildNumber < MIN_BUILD_NUMBER) {
    problems.push(`build-number.json buildNumber must be a whole number, ${MIN_BUILD_NUMBER} or higher.`);
  }
  if (resolved.ios?.buildNumber !== String(buildNumber) || resolved.android?.versionCode !== buildNumber) {
    problems.push(
      `Expo would build iOS ${String(resolved.ios?.buildNumber)} and Android ${String(resolved.android?.versionCode)}, ` +
        `not ${String(buildNumber)} for both. app.config.js must take both from build-number.json.`,
    );
  }
  if (appJson.ios?.buildNumber !== undefined || appJson.android?.versionCode !== undefined) {
    problems.push('Remove ios.buildNumber and android.versionCode from app.json: build-number.json is the only place.');
  }
  for (const platform of ['ios', 'android'] as const) {
    for (const override of ['version', 'runtimeVersion'] as const) {
      if (resolved[platform]?.[override] !== undefined) {
        problems.push(`Remove ${platform}.${override}: both apps share the top-level value.`);
      }
    }
  }
  if (easJson.cli?.appVersionSource !== 'local') {
    problems.push('eas.json cli.appVersionSource must be "local", so EAS builds the number in this repository.');
  }
  for (const [name, profile] of Object.entries(easJson.build ?? {})) {
    if (profile.autoIncrement || profile.ios?.autoIncrement || profile.android?.autoIncrement) {
      problems.push(`eas.json profile "${name}" must not set autoIncrement: only ${RELEASE_COMMAND} raises the number.`);
    }
  }
  for (const [name, script] of Object.entries(packageJson.scripts ?? {})) {
    if (/eas build\b.*(--profile|-e)[ =]production\b/.test(script)) {
      problems.push(`package.json script "${name}" builds for the stores without raising the number. Use ${RELEASE_COMMAND}.`);
    }
  }
  return problems;
}

export function releaseTag(version: string, buildNumber: number): string {
  return `v${version}+${buildNumber}`;
}

/**
 * One above both the number in the repository and every number already tagged, so a release made from a folder that
 * does not hold the last release commit cannot reuse its number. The stores refuse a number they have seen.
 */
export function nextBuildNumber(current: number, tags: readonly string[]): number {
  const tagged = tags.map((tag) => /^v\d+\.\d+\.\d+\+(\d+)$/.exec(tag)?.[1]).filter(Boolean).map(Number);
  return Math.max(current, ...tagged) + 1;
}

export const RELEASE_LOG_PATH = 'docs/RELEASES.md';
const TABLE_HEADER = '| Version | Build | Commit | Date | Updates published | Store status |';

/** The log with a row for this build at the top of the table, or null when the table is not where it should be. */
export function addReleaseRow(
  log: string,
  row: { version: string; buildNumber: number; commit: string; date: string },
): string | null {
  const lines = log.split('\n');
  const header = lines.indexOf(TABLE_HEADER);
  if (header < 0 || !lines[header + 1]?.startsWith('|---')) return null;
  lines.splice(header + 2, 0, `| ${row.version} | ${row.buildNumber} | ${row.commit} | ${row.date} | none yet | build started |`);
  return lines.join('\n');
}
