/**
 * One version and one build number for both apps, and the one way a store build is cut (AGENTS.md section 56).
 * Nothing here builds anything: the release command runs in a throwaway repository, with a throwaway "GitHub" and
 * stand-ins for `npm` and `eas`.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';

import { getConfig } from '@expo/config';

import withBuildNumber from '../app.config.js';
import { MIN_BUILD_NUMBER, addReleaseRow, nextBuildNumber, versionProblems, type VersionInputs } from '../lib/storeRelease';

const ROOT = join(__dirname, '..');
const json = (file: string, folder = ROOT) => JSON.parse(readFileSync(join(folder, file), 'utf8'));
const numberInRepository = json('build-number.json').buildNumber as number;

const scratch: string[] = [];
after(() => scratch.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

describe('the one build number', () => {
  it('is what Expo gives both platforms, and is above every number the stores have seen', () => {
    const { exp } = getConfig(ROOT, { skipSDKVersionRequirement: true, skipPlugins: true });
    assert.equal(exp.ios?.buildNumber, String(numberInRepository));
    assert.equal(exp.android?.versionCode, numberInRepository);
    assert.ok(numberInRepository >= 100 && MIN_BUILD_NUMBER === 100);
  });

  it('replaces any number the base config carries', () => {
    const config = withBuildNumber({
      config: { ios: { buildNumber: '7', bundleIdentifier: 'a' }, android: { versionCode: 3, package: 'b' } },
    });
    assert.deepEqual(config.ios, { buildNumber: String(numberInRepository), bundleIdentifier: 'a' });
    assert.deepEqual(config.android, { versionCode: numberInRepository, package: 'b' });
  });

  it('has nothing wrong with it in this repository', () => {
    const appJson = json('app.json').expo;
    const resolved = withBuildNumber({ config: structuredClone(appJson) });
    const inputs = { appJson, resolved, buildNumber: numberInRepository, packageJson: json('package.json'), easJson: json('eas.json') };
    assert.deepEqual(versionProblems(inputs), []);
  });

  const good = (): VersionInputs => ({
    appJson: { version: '1.0.0', ios: {}, android: {} },
    resolved: { version: '1.0.0', ios: { buildNumber: '120' }, android: { versionCode: 120 } },
    buildNumber: 120,
    packageJson: { version: '1.0.0', scripts: { 'release:store': 'tsx scripts/release-store.ts' } },
    easJson: { cli: { appVersionSource: 'local' }, build: { production: {}, preview: {} } },
  });

  const ways: [string, (inputs: VersionInputs) => void, string][] = [
    ['a number below 100', (i) => {
      i.buildNumber = 99;
      i.resolved = { ios: { buildNumber: '99' }, android: { versionCode: 99 } };
    }, '100 or higher'],
    ['a number written as text', (i) => { i.buildNumber = '120'; }, '100 or higher'],
    ['a different number for Android', (i) => { i.resolved.android = { versionCode: 121 }; }, 'for both'],
    ['a different number for iOS', (i) => { i.resolved.ios = { buildNumber: '121' }; }, 'for both'],
    ['a second Android number in app.json', (i) => { i.appJson.android = { versionCode: 120 }; }, 'only place'],
    ['a second iOS number in app.json', (i) => { i.appJson.ios = { buildNumber: '7' }; }, 'only place'],
    ['its own iOS version', (i) => { i.resolved.ios!.version = '2.0.0'; }, 'Remove ios.version'],
    ['its own Android version', (i) => { i.resolved.android!.version = '2.0.0'; }, 'Remove android.version'],
    ['its own iOS update lane', (i) => { i.resolved.ios!.runtimeVersion = '2'; }, 'Remove ios.runtimeVersion'],
    ['its own Android update lane', (i) => { i.resolved.android!.runtimeVersion = '2'; }, 'Remove android.runtimeVersion'],
    ['numbers kept by EAS', (i) => { i.easJson.cli!.appVersionSource = 'remote'; }, 'must be "local"'],
    ['EAS raising numbers', (i) => { i.easJson.build!.production = { autoIncrement: true }; }, 'autoIncrement'],
    ['EAS raising one platform', (i) => { i.easJson.build!.preview = { ios: { autoIncrement: 'buildNumber' } }; }, 'autoIncrement'],
    ['two versions in the repository', (i) => { i.packageJson.version = '1.1.0'; }, 'must equal'],
    ['a version that is not three numbers', (i) => { i.appJson.version = i.packageJson.version = '1.1'; }, 'three numbers'],
    ['a script that builds for one store without a new number', (i) => {
      i.packageJson.scripts!['eas:ios:store'] = 'npm run prebuild:release && eas build --platform ios --profile production';
    }, 'without raising the number'],
  ];

  it('accepts the fixture the cases below break', () => assert.deepEqual(versionProblems(good()), []));

  for (const [name, breakIt, expected] of ways) {
    it(`refuses ${name}`, () => {
      const inputs = good();
      breakIt(inputs);
      assert.ok(versionProblems(inputs).some((problem) => problem.includes(expected)), versionProblems(inputs).join('\n'));
    });
  }

  it('counts on from the highest number in the files or the release tags', () => {
    assert.equal(nextBuildNumber(100, ['']), 101);
    assert.equal(nextBuildNumber(101, ['v1.0.0+101', 'archive/other-9999']), 102);
    assert.equal(nextBuildNumber(101, ['v1.1.0+140', 'v1.0.0+101']), 141);
  });

  it('adds the newest row at the top of the release table, or says the table is gone', () => {
    const row = { version: '1.0.0', buildNumber: 101, commit: 'abc1234', date: '2026-12-24' };
    const lines = addReleaseRow(readFileSync(join(ROOT, 'docs/RELEASES.md'), 'utf8'), row)!.split('\n');
    const at = lines.findIndex((line) => line.startsWith('|---')) + 1;
    assert.equal(lines[at], '| 1.0.0 | 101 | abc1234 | 2026-12-24 | none yet | build started |');
    assert.equal(addReleaseRow('# Releases\n', row), null);
  });
});

type Call = { tool: string; args: string[]; number?: number; tags?: string; changes?: string };

/** A repository holding what the release command reads, with a `main` on a throwaway origin. */
function makeRepository() {
  const folder = mkdtempSync(join(tmpdir(), 'release-store-test-'));
  scratch.push(folder);
  const work = join(folder, 'work');
  const bin = join(folder, 'bin');
  const log = join(folder, 'calls.jsonl');
  mkdirSync(bin);
  writeFileSync(log, '');

  for (const file of ['app.json', 'app.config.js', 'eas.json', 'package.json', 'docs/RELEASES.md', 'lib/storeRelease.ts', 'scripts/release-store.ts']) {
    mkdirSync(dirname(join(work, file)), { recursive: true });
    cpSync(join(ROOT, file), join(work, file));
  }
  writeFileSync(join(work, 'build-number.json'), '{\n  "buildNumber": 100\n}\n');

  // Stand-ins. `npm` is asked only for the release checks; `eas` records what it was asked and what it saw.
  const fake = (name: string, source: string) => {
    writeFileSync(join(bin, name), `#!/usr/bin/env node\nconst fs = require('node:fs'), cp = require('node:child_process');\nconst args = process.argv.slice(2);\nconst record = (call) => fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(call) + '\\n');\n${source}`);
    chmodSync(join(bin, name), 0o755);
  };
  fake('npm', `record({ tool: 'npm', args });
if (process.env.SHOONAYA_TEST_CHECKS === 'fail') process.exit(1);
if (process.env.SHOONAYA_TEST_CHECKS === 'leave-a-file') fs.writeFileSync('left-behind.txt', 'x');`);
  fake('eas', `if (args[0] === 'whoami') process.exit(process.env.SHOONAYA_TEST_EAS === 'signed-out' ? 1 : 0);
const git = (...a) => cp.execFileSync('git', a, { encoding: 'utf8' }).trim();
record({ tool: 'eas', args, number: JSON.parse(fs.readFileSync('build-number.json', 'utf8')).buildNumber, tags: git('tag', '--points-at', 'HEAD'), changes: git('status', '--porcelain') });
process.exit(process.env.SHOONAYA_TEST_EAS === 'build-fails' ? 1 : 0);`);
  symlinkSync(process.execPath, join(bin, 'node'));
  symlinkSync(spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim(), join(bin, 'git'));

  // Only the stand-ins and system tools are reachable, and HOME holds no EAS or git login.
  const env = {
    PATH: [bin, join(ROOT, 'node_modules', '.bin'), '/usr/bin', '/bin'].join(':'),
    HOME: folder,
    TMPDIR: folder,
    GIT_CONFIG_NOSYSTEM: '1',
  } as unknown as NodeJS.ProcessEnv;
  for (const name of ['npm', 'eas']) {
    const found = spawnSync('/bin/sh', ['-c', `command -v ${name}`], { env, encoding: 'utf8' });
    assert.equal(found.stdout.trim(), join(bin, name), `the stand-in must be the ${name} that runs`);
  }

  const git = (args: string[], cwd = work) => {
    const run = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    assert.equal(run.status, 0, `git ${args.join(' ')}: ${run.stderr}`);
    return run.stdout.trim();
  };
  const identify = (cwd: string) => {
    git(['config', 'user.name', 'Release Test'], cwd);
    git(['config', 'user.email', 'release@example.test'], cwd);
  };
  git(['init', '--bare', '-b', 'main', 'origin.git'], folder);
  git(['init', '-b', 'main'], work);
  identify(work);
  git(['add', '-A']);
  git(['commit', '-m', 'start']);
  git(['remote', 'add', 'origin', join(folder, 'origin.git')]);
  git(['push', 'origin', 'main']);

  /** Runs `npm run release:store`, as package.json defines it. */
  const release = (args = '', extraEnv: Record<string, string> = {}) => {
    const command = json('package.json', work).scripts['release:store'] as string;
    const run = spawnSync('/bin/sh', ['-c', `${command} ${args}`], { cwd: work, env: { ...env, ...extraEnv }, encoding: 'utf8', timeout: 60_000 });
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  };
  const calls = (): Call[] => readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const state = () => ({ head: git(['rev-parse', 'HEAD']), tags: git(['tag']), number: json('build-number.json', work).buildNumber });

  /** Someone else's commit arrives on main. */
  const moveMainOn = () => {
    const other = join(folder, 'other');
    git(['clone', join(folder, 'origin.git'), other], folder);
    identify(other);
    git(['commit', '--allow-empty', '-m', 'a fix on main'], other);
    git(['push', 'origin', 'main'], other);
  };

  return { work, git, release, calls, state, moveMainOn };
}

describe('npm run release:store', () => {
  const refusesBeforeChecking = (name: string, arrange: (repo: ReturnType<typeof makeRepository>) => void, expected: string, args = '', env = {}) => {
    it(`refuses ${name}, before the release checks`, () => {
      const repo = makeRepository();
      arrange(repo);
      const before = repo.state();
      const { status, output } = repo.release(args, env);
      assert.equal(status, 1, output);
      assert.ok(output.includes('Nothing was released.') && output.includes(expected), output);
      assert.deepEqual(repo.calls(), []);
      assert.deepEqual(repo.state(), before);
    });
  };

  refusesBeforeChecking('an edited file', (repo) => writeFileSync(join(repo.work, 'app.json'), `${readFileSync(join(repo.work, 'app.json'), 'utf8')}\n`), 'not committed');
  refusesBeforeChecking('a file git has never seen', (repo) => writeFileSync(join(repo.work, 'new.ts'), 'x'), 'not committed');
  refusesBeforeChecking('a folder that is behind main', (repo) => repo.moveMainOn(), 'does not hold everything on main');
  refusesBeforeChecking('when EAS is signed out', () => {}, 'eas login', '', { SHOONAYA_TEST_EAS: 'signed-out' });
  refusesBeforeChecking('a single platform', () => {}, 'Unknown option', '--platform ios');

  for (const [name, mode, expected] of [
    ['the release checks fail', 'fail', 'The release checks failed.'],
    ['the checks leave a file behind', 'leave-a-file', 'not committed'],
  ]) {
    it(`changes and builds nothing when ${name}`, () => {
      const repo = makeRepository();
      const before = repo.state();
      const { status, output } = repo.release('', { SHOONAYA_TEST_CHECKS: mode });
      assert.equal(status, 1, output);
      assert.ok(output.includes(expected), output);
      assert.deepEqual(repo.calls().map((call) => call.tool), ['npm']);
      assert.deepEqual(repo.state(), before);
    });
  }

  it('dry run: runs the release checks, says what it would do, and changes and builds nothing', () => {
    const repo = makeRepository();
    const before = repo.state();
    const { status, output } = repo.release('--dry-run');
    assert.equal(status, 0, output);
    assert.ok(output.includes('Nothing was changed') && output.includes('v1.0.0+101'), output);
    assert.ok(output.includes('eas build --platform all --profile production'), output);
    assert.deepEqual(repo.calls(), [{ tool: 'npm', args: ['run', 'prebuild:release'] }]);
    assert.deepEqual(repo.state(), before);
    assert.equal(repo.git(['status', '--porcelain']), '');
  });

  it('raises the number, records it, commits, tags, then builds both apps from that commit', () => {
    const repo = makeRepository();
    const start = repo.git(['rev-parse', '--short', 'HEAD']);
    const { status, output } = repo.release();
    assert.equal(status, 0, output);
    assert.deepEqual(repo.calls(), [
      { tool: 'npm', args: ['run', 'prebuild:release'] },
      { tool: 'eas', args: ['build', '--platform', 'all', '--profile', 'production'], number: 101, tags: 'v1.0.0+101', changes: '' },
    ]);
    assert.equal(repo.git(['log', '-1', '--format=%s']), 'chore(release): 1.0.0 build 101');
    assert.deepEqual(repo.git(['show', '--name-only', '--format=', 'HEAD']).split('\n').sort(), ['build-number.json', 'docs/RELEASES.md']);
    assert.ok(readFileSync(join(repo.work, 'docs/RELEASES.md'), 'utf8').includes(`| 1.0.0 | 101 | ${start} |`));
    // Nothing left the machine.
    assert.equal(repo.git(['rev-parse', '--short', 'origin/main']), start);
  });

  it('never gives two releases one number, even when the files are behind the tags', () => {
    const repo = makeRepository();
    assert.equal(repo.release().status, 0);
    assert.equal(repo.release().status, 0);
    assert.equal(repo.state().number, 102);
    repo.git(['tag', 'v1.0.0+150', 'HEAD~2']);
    assert.equal(repo.release().status, 0);
    assert.equal(repo.state().number, 151);
  });

  it('keeps the commit and tag when a build fails, and says how to retry', () => {
    const repo = makeRepository();
    const { status, output } = repo.release('--non-interactive --no-wait', { SHOONAYA_TEST_EAS: 'build-fails' });
    assert.equal(status, 1, output);
    assert.ok(output.includes('v1.0.0+101 is already committed and tagged') && output.includes('retry only the platform'), output);
    assert.deepEqual(repo.calls()[1].args, ['build', '--platform', 'all', '--profile', 'production', '--non-interactive', '--no-wait']);
    assert.equal(repo.state().tags, 'v1.0.0+101');
    assert.equal(repo.state().number, 101);
  });
});
