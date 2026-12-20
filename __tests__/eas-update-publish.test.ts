/**
 * An over-the-air update is built with the settings of its channel's eas.json profile (AGENTS.md section 50).
 * Nothing here publishes or bundles: the script runs against stand-ins for `expo` and `eas`, with no login.
 * Assertions never print a setting's value.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import { UpdateRefused, bundleProblems, planUpdatePublish, type EasJson } from '../lib/updatePublish';

const ROOT = join(__dirname, '..');
const WEB_ID = 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID';
const PRODUCTION = ['--channel', 'production', '--message', 'test'];
const repoEasJson = JSON.parse(readFileSync(join(ROOT, 'eas.json'), 'utf8')) as Required<EasJson>;

const fixture: EasJson = {
  build: {
    base: { env: { EXPO_PUBLIC_API_BASE: 'https://api.example.test', EXPO_PUBLIC_APP_ENV: 'x' } },
    development: { extends: 'base', channel: 'development', env: { [WEB_ID]: 'development-client-id' } },
    simulator: { extends: 'development' },
    preview: { extends: 'base', channel: 'preview', env: { [WEB_ID]: 'preview-web-client-id', EXPO_PUBLIC_APP_ENV: 'preview' } },
    production: { extends: 'base', channel: 'production', env: { [WEB_ID]: 'production-web-client-id', EXPO_PUBLIC_APP_ENV: 'production' } },
  },
};

const scratch: string[] = [];
const temporaryFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), 'eas-update-test-'));
  scratch.push(folder);
  return folder;
};
after(() => scratch.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

const refusal = (pattern: RegExp) => (error: unknown) => error instanceof UpdateRefused && pattern.test(error.message);

describe('planUpdatePublish', () => {
  it('uses the channel profile, including what it inherits, and nothing public from the shell', () => {
    const plan = planUpdatePublish(fixture, PRODUCTION, {
      PATH: '/bin',
      [WEB_ID]: 'preview-web-client-id',
      EXPO_PUBLIC_MANDALI_SCREENSHOT_DEMO: '1',
    });
    assert.equal(plan.env[WEB_ID], 'production-web-client-id');
    assert.equal(plan.env.EXPO_PUBLIC_API_BASE, 'https://api.example.test');
    assert.equal('EXPO_PUBLIC_MANDALI_SCREENSHOT_DEMO' in plan.env, false);
    assert.equal(plan.env.PATH, '/bin');
    assert.equal(plan.env.EXPO_NO_DOTENV, '1');
    assert.deepEqual(plan.profiles, ['production']);
  });

  it('bundles with a fresh cache, then uploads that folder without bundling again', () => {
    const plan = planUpdatePublish(fixture, [...PRODUCTION, '--clear-cache', '--non-interactive'], {});
    assert.deepEqual(plan.bundleArgs('out'), ['export', '--output-dir', 'out', '--source-maps', '--dump-assetmap', '--platform', 'ios', '--platform', 'android', '--clear']);
    assert.deepEqual(plan.uploadArgs('out'), ['update', ...PRODUCTION, '--non-interactive', '--skip-bundler', '--input-dir', 'out']);
    const one = planUpdatePublish(fixture, ['--channel=preview', '-m', '--branch', '-p', 'ios'], {});
    assert.deepEqual(one.platforms, ['ios']);
    assert.deepEqual(one.uploadArgs('out'), ['update', '--channel=preview', '-m', '--branch', '-p', 'ios', '--skip-bundler', '--input-dir', 'out']);
  });

  it('accepts a channel shared by profiles that agree', () => {
    assert.deepEqual(planUpdatePublish(fixture, ['--channel', 'development'], {}).profiles, ['development', 'simulator']);
  });

  it('refuses options that change the audience, the settings or the bundle', () => {
    for (const extra of [['--branch', 'production'], ['--auto'], ['--skip-bundler'], ['--input-dir', 'dist'], ['--emit-metadata']]) {
      assert.throws(() => planUpdatePublish(fixture, [...PRODUCTION, ...extra], {}), refusal(/is not allowed/), extra.join(' '));
    }
    for (const extra of [['--environment', 'production'], ['--environment=preview']]) {
      assert.throws(() => planUpdatePublish(fixture, [...PRODUCTION, ...extra], {}), refusal(/leave out --environment/));
    }
    assert.throws(() => planUpdatePublish(fixture, [...PRODUCTION, '--platform', 'web'], {}), refusal(/--platform must be/));
  });

  it('refuses a missing, repeated or unknown channel', () => {
    for (const argv of [[], ['--message', 'x'], ['--channel'], ['--channel='], [...PRODUCTION, '--channel', 'preview']]) {
      assert.throws(() => planUpdatePublish(fixture, argv, {}), UpdateRefused, argv.join(' '));
    }
    assert.throws(() => planUpdatePublish(fixture, ['--channel', 'staging'], {}), refusal(/No build profile/));
  });

  it('refuses when profiles sharing a channel disagree', () => {
    const split: EasJson = { build: { ...fixture.build, simulator: { extends: 'development', env: { [WEB_ID]: 'other' } } } };
    assert.throws(() => planUpdatePublish(split, ['--channel', 'development'], {}), refusal(/disagree on EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/));
  });

  it('refuses when the channel profile lacks a setting another profile has, even if the shell has it', () => {
    const short: EasJson = { build: { ...fixture.build, production: { extends: 'base', channel: 'production' } } };
    assert.throws(() => planUpdatePublish(short, PRODUCTION, { [WEB_ID]: 'from-the-shell' }), refusal(/has no value for EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/));
  });
});

describe('bundleProblems', () => {
  const plan = planUpdatePublish(fixture, PRODUCTION, {});
  const good = 'preview production https://api.example.test production-web-client-id';

  it('passes bundles that hold this channel’s settings, ignoring values too short to tell apart', () => {
    assert.deepEqual(bundleProblems(plan, { ios: good, android: good }), []);
  });

  it('names a missing setting, another profile’s value and a missing bundle', () => {
    assert.deepEqual(bundleProblems(plan, { ios: 'https://api.example.test preview-web-client-id' }), [
      `the ios bundle does not hold this channel's ${WEB_ID}`,
      `the ios bundle holds another profile's ${WEB_ID}`,
      'no android bundle was made',
    ]);
    assert.deepEqual(bundleProblems(plan, { ios: good, android: `${good} development-client-id` }), [
      `the android bundle holds another profile's ${WEB_ID}`,
    ]);
  });
});

describe('the loader Expo uses', () => {
  it('reads no local .env file under the plan’s settings', () => {
    const folder = temporaryFolder();
    writeFileSync(join(folder, '.env'), `${WEB_ID}=from-dot-env\nEXPO_PUBLIC_ONLY_IN_DOT_ENV=from-dot-env\n`);
    const read = (env: Record<string, string | undefined>) => {
      const code = `require('@expo/env').loadProjectEnv(${JSON.stringify(folder)}, { silent: true, mode: 'production' });
        process.stdout.write(JSON.stringify([process.env.EXPO_PUBLIC_ONLY_IN_DOT_ENV ?? null, process.env.${WEB_ID} === 'from-dot-env']));`;
      const run = spawnSync(process.execPath, ['-e', code], { cwd: ROOT, env: env as NodeJS.ProcessEnv, encoding: 'utf8' });
      assert.equal(run.status, 0, run.stderr);
      return JSON.parse(run.stdout) as [string | null, boolean];
    };
    const plan = planUpdatePublish(repoEasJson, PRODUCTION, { PATH: process.env.PATH });
    assert.deepEqual(read(plan.env), [null, false]);
    // Control: without the plan the same loader does read the file, so the check above is not empty.
    assert.deepEqual(read({ PATH: process.env.PATH }), ['from-dot-env', true]);
  });
});

// The stand-in `expo` puts the public settings it was given into each "bundle", as the real one builds them into the
// app. With SHOONAYA_TEST_STALE it puts the preview profile's in instead, as a stale cache did.
const fakeExpo = (preview: Record<string, string>) => `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
const argv = process.argv.slice(2);
const folder = argv[argv.indexOf('--output-dir') + 1];
const settings = process.env.SHOONAYA_TEST_STALE
  ? ${JSON.stringify(preview)}
  : Object.fromEntries(Object.entries(process.env).filter(([name]) => name.startsWith('EXPO_PUBLIC_')));
const fileMetadata = {};
argv.forEach((arg, i) => {
  if (arg !== '--platform') return;
  fs.writeFileSync(path.join(folder, argv[i + 1] + '.hbc'), JSON.stringify(settings));
  fileMetadata[argv[i + 1]] = { bundle: argv[i + 1] + '.hbc', assets: [] };
});
fs.writeFileSync(path.join(folder, 'metadata.json'), JSON.stringify({ fileMetadata }));
`;

// The stand-in `eas` records what it was asked to do and which bundles it was handed.
const fakeEas = (captured: string) => `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
const argv = process.argv.slice(2);
const at = argv.indexOf('--input-dir');
const bundles = at < 0 ? [] : ['ios', 'android'].map((p) => JSON.parse(fs.readFileSync(path.join(argv[at + 1], p + '.hbc'), 'utf8')));
fs.writeFileSync(${JSON.stringify(captured)}, JSON.stringify({ args: argv, env: process.env, bundles }));
`;

type Upload = { args: string[]; env: Record<string, string>; bundles: Record<string, string>[] };

/** Runs what `npm run eas:update` runs after its gate. The stand-ins come first on PATH and HOME holds no login. */
function publish(args: string, extraEnv: Record<string, string> = {}) {
  const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  const steps = scripts['eas:update'].split('&&').map((step) => step.trim());
  assert.equal(steps.length, 2);
  assert.equal(steps[0], 'npm run prebuild:release');

  const folder = temporaryFolder();
  const bin = join(folder, 'bin');
  const captured = join(folder, 'captured.json');
  mkdirSync(bin);
  symlinkSync(process.execPath, join(bin, 'node'));
  for (const [name, source] of [['expo', fakeExpo(repoEasJson.build.preview.env ?? {})], ['eas', fakeEas(captured)]]) {
    writeFileSync(join(bin, name), source);
    chmodSync(join(bin, name), 0o755);
  }
  const env = {
    PATH: [bin, join(ROOT, 'node_modules', '.bin'), '/usr/bin', '/bin'].join(':'),
    HOME: folder,
    TMPDIR: folder,
    [WEB_ID]: 'left-over-on-this-machine',
    ...extraEnv,
  } as unknown as NodeJS.ProcessEnv;
  for (const name of ['expo', 'eas']) {
    const found = spawnSync('/bin/sh', ['-c', `command -v ${name}`], { env, encoding: 'utf8' });
    assert.equal(found.stdout.trim(), join(bin, name), `the stand-in must be the ${name} that runs`);
  }

  const run = spawnSync('/bin/sh', ['-c', `${steps[1]} ${args}`], { cwd: ROOT, env, encoding: 'utf8', timeout: 60_000 });
  const upload = existsSync(captured) ? (JSON.parse(readFileSync(captured, 'utf8')) as Upload) : null;
  return { status: run.status, output: `${run.stdout}${run.stderr}`, upload };
}

describe('npm run eas:update', () => {
  const production = repoEasJson.build.production.env ?? {};

  it('uploads bundles built with the production profile, not with what is on this machine', () => {
    const { status, output, upload } = publish('--channel production --message test');
    assert.equal(status, 0);
    assert.ok(upload, 'eas was not run');
    assert.equal(upload.bundles.length, 2, 'eas was not handed a checked bundle');
    for (const bundle of upload.bundles) {
      for (const [name, value] of Object.entries(production)) assert.ok(bundle[name] === value, `the bundle does not hold the production ${name}`);
    }
    assert.deepEqual(upload.args.slice(0, -1), ['update', '--channel', 'production', '--message', 'test', '--skip-bundler', '--input-dir']);
    assert.equal(upload.env.EXPO_NO_DOTENV, '1');
    for (const value of Object.values(production).filter((v) => v.length >= 16)) assert.ok(!output.includes(value), 'a value was printed');
  });

  it('uploads nothing when the bundle holds another profile’s values', () => {
    const { status, output, upload } = publish('--channel production --message test', { SHOONAYA_TEST_STALE: '1' });
    assert.equal(status, 1);
    assert.equal(upload, null);
    assert.ok(output.includes('Nothing was published. The bundle check failed'));
    assert.ok(output.includes(`the ios bundle holds another profile's ${WEB_ID}`));
  });

  it('runs neither command when it refuses the request', () => {
    const { status, output, upload } = publish('--channel production --environment production');
    assert.equal(status, 1);
    assert.equal(upload, null);
    assert.ok(output.includes('Nothing was published.'));
    assert.ok(!output.includes('Publishing to channel'));
  });
});
