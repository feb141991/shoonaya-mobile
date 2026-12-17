/**
 * What an over-the-air update is built with (AGENTS.md section 50).
 *
 * `eas update` takes its EXPO_PUBLIC_* settings from the shell and the local .env files, or, with `--environment`, from
 * the EAS server. Neither is the eas.json profile the installed app was built with. So the publish is planned here:
 * bundle with the settings of the profile that owns the channel and nothing else, check what the bundle holds, and
 * upload that bundle without letting eas-cli bundle again.
 */

type EasProfile = { extends?: string; channel?: string; env?: Record<string, string> };

export type EasJson = { build?: Record<string, EasProfile> };

export type Platform = 'ios' | 'android';

/** A setting name and value. The value is never printed. */
export type Setting = { name: string; value: string };

export type UpdatePlan = {
  channel: string;
  /** The eas.json profiles that build apps on this channel. */
  profiles: string[];
  settingNames: string[];
  platforms: Platform[];
  env: Record<string, string | undefined>;
  /** Arguments for `expo`, writing into the given folder. */
  bundleArgs: (folder: string) => string[];
  /** Arguments for `eas`, uploading the bundle in the given folder. */
  uploadArgs: (folder: string) => string[];
  /** Values every bundle must hold. */
  wanted: Setting[];
  /** Other profiles' values that no bundle may hold. */
  unwanted: Setting[];
};

/** A publish this script will not run. The message is for the person publishing. */
export class UpdateRefused extends Error {}

const PUBLIC_PREFIX = 'EXPO_PUBLIC_';
// Shorter values ("production", "preview") are ordinary words that any bundle holds, so they prove nothing.
const CHECKABLE_LENGTH = 16;
const USAGE = 'Use: npm run eas:update -- --channel <channel> --message "<message>"';

// Only these are accepted. Anything else is refused, because it can change which apps receive the update (--branch,
// --auto), bring in other settings (--environment) or publish a bundle that was not checked (--input-dir, --skip-bundler).
const VALUE_FLAGS = new Set(['--channel', '--message', '-m', '--platform', '-p', '--rollout-percentage', '--private-key-path']);
const SWITCHES = new Set(['--clear-cache', '--non-interactive', '--json']);

function readArguments(argv: readonly string[]) {
  const channels: string[] = [];
  let platform = 'all';
  const upload: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, ...rest] = argv[index].split('=');
    const inline = rest.length > 0 ? rest.join('=') : undefined;
    if (SWITCHES.has(flag) && inline === undefined) {
      if (flag !== '--clear-cache') upload.push(flag); // the cache is cleared when bundling, always
      continue;
    }
    if (flag === '--environment') {
      throw new UpdateRefused(`Updates do not use the settings stored on the EAS server, so leave out --environment. ${USAGE}`);
    }
    if (!VALUE_FLAGS.has(flag)) throw new UpdateRefused(`"${argv[index]}" is not allowed when publishing an update. ${USAGE}`);
    const value = inline ?? argv[++index];
    if (value === undefined) throw new UpdateRefused(`${flag} needs a value.`);
    if (flag === '--channel') channels.push(value);
    if (flag === '--platform' || flag === '-p') platform = value;
    upload.push(...(inline === undefined ? [flag, value] : [argv[index]]));
  }
  if (channels.length !== 1 || !channels[0]) {
    throw new UpdateRefused('Name exactly one channel: --channel production, --channel preview or --channel development.');
  }
  if (!['all', 'ios', 'android'].includes(platform)) throw new UpdateRefused('--platform must be all, ios or android.');
  const platforms: Platform[] = platform === 'all' ? ['ios', 'android'] : [platform as Platform];
  return { channel: channels[0], platforms, upload };
}

/** A profile with everything it inherits through `extends`. */
function resolveProfile(profiles: Record<string, EasProfile>, name: string, seen: string[] = []): EasProfile {
  const profile = profiles[name];
  if (!profile || seen.includes(name)) throw new UpdateRefused(`eas.json: profile "${name}" is missing or extends itself.`);
  if (!profile.extends) return profile;
  const parent = resolveProfile(profiles, profile.extends, [...seen, name]);
  return { ...parent, ...profile, env: { ...parent.env, ...profile.env } };
}

function differingNames(a: Record<string, string>, b: Record<string, string>): string[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name]).sort();
}

export function planUpdatePublish(
  easJson: EasJson,
  argv: readonly string[],
  shellEnv: Record<string, string | undefined>,
): UpdatePlan {
  const { channel, platforms, upload } = readArguments(argv);
  const all = easJson.build ?? {};
  const resolved = Object.keys(all).map((name) => ({ name, profile: resolveProfile(all, name) }));
  const matching = resolved.filter(({ profile }) => profile.channel === channel);
  if (matching.length === 0) throw new UpdateRefused(`No build profile in eas.json uses the channel "${channel}".`);

  const settings = matching[0].profile.env ?? {};
  for (const { name, profile } of matching.slice(1)) {
    const differing = differingNames(settings, profile.env ?? {});
    if (differing.length > 0) {
      throw new UpdateRefused(
        `Profiles "${matching[0].name}" and "${name}" share the channel "${channel}" but disagree on ${differing.join(', ')}. One update cannot serve both.`,
      );
    }
  }

  // Every public setting any profile defines is one the app may read, so the chosen profile must define it too.
  const everyPublic = resolved
    .flatMap(({ profile }) => Object.entries(profile.env ?? {}))
    .filter(([name]) => name.startsWith(PUBLIC_PREFIX));
  const missing = [...new Set(everyPublic.map(([name]) => name))].filter((name) => !settings[name]?.trim()).sort();
  if (missing.length > 0) {
    throw new UpdateRefused(`eas.json profile "${matching[0].name}" has no value for ${missing.join(', ')}.`);
  }

  const checkable = (entries: [string, string][]) =>
    entries.filter(([name, value]) => name.startsWith(PUBLIC_PREFIX) && value.length >= CHECKABLE_LENGTH);
  const wanted = checkable(Object.entries(settings)).map(([name, value]) => ({ name, value }));
  const unwanted = [...new Map(checkable(everyPublic).map(([name, value]) => [value, { name, value }])).values()].filter(
    ({ value }) => !wanted.some((setting) => setting.value.includes(value)),
  );

  // A public setting left in the shell would be built into the app, so none is carried over.
  const env = Object.fromEntries(Object.entries(shellEnv).filter(([name]) => !name.startsWith(PUBLIC_PREFIX)));

  return {
    channel,
    profiles: matching.map(({ name }) => name),
    settingNames: Object.keys(settings).sort(),
    platforms,
    env: {
      ...env,
      ...settings,
      EXPO_NO_DOTENV: '1', // the local .env files are never read
      EAS_UPDATE_SKIP_ENVIRONMENT_CHECK: '1', // eas-cli would otherwise ask for a server environment
    },
    bundleArgs: (folder) => [
      'export',
      '--output-dir',
      folder,
      '--source-maps',
      '--dump-assetmap',
      ...platforms.flatMap((platform) => ['--platform', platform]),
      '--clear', // the bundler's cache key does not include setting values
    ],
    uploadArgs: (folder) => ['update', ...upload, '--skip-bundler', '--input-dir', folder],
    wanted,
    unwanted,
  };
}

/** Why these bundles must not be published. Empty when they hold this plan's settings and no other profile's. */
export function bundleProblems(
  plan: Pick<UpdatePlan, 'platforms' | 'wanted' | 'unwanted'>,
  bundles: Partial<Record<Platform, { includes: (value: string) => boolean }>>,
): string[] {
  return plan.platforms.flatMap((platform) => {
    const bundle = bundles[platform];
    if (!bundle) return [`no ${platform} bundle was made`];
    return [
      ...plan.wanted.filter(({ value }) => !bundle.includes(value)).map(({ name }) => `the ${platform} bundle does not hold this channel's ${name}`),
      ...plan.unwanted.filter(({ value }) => bundle.includes(value)).map(({ name }) => `the ${platform} bundle holds another profile's ${name}`),
    ];
  });
}
