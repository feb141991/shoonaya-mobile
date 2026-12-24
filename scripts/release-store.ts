/**
 * Cuts one store build of both apps with one new build number (AGENTS.md section 56).
 *
 *   npm run release:store -- --dry-run   every check, then says what it would do; changes nothing
 *   npm run release:store                raises the number, records it, commits, tags and starts both EAS builds
 *
 * It never pushes and never submits to a store.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import withBuildNumber from '../app.config.js';
import { RELEASE_LOG_PATH, addReleaseRow, nextBuildNumber, releaseTag, versionProblems } from '../lib/storeRelease';

const ROOT = path.join(__dirname, '..');
const NUMBER_PATH = 'build-number.json';
const SWITCHES = ['--dry-run', '--non-interactive', '--no-wait'];

class Refused extends Error {}

const say = (line: string) => process.stdout.write(`${line}\n`);
const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');
const readJson = (file: string) => JSON.parse(read(file));

/** Runs a command and returns what it printed. */
function quiet(command: string, args: string[]) {
  const run = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8' });
  return { ok: !run.error && run.status === 0, out: (run.stdout ?? '').trim() };
}

/** Runs a command in view of the person releasing. */
function shown(command: string, args: string[]): boolean {
  const run = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });
  if (run.error) console.error(`Could not run ${command}: ${run.error.message}`);
  return run.status === 0;
}

function git(args: string[], failure: string): string {
  const run = quiet('git', args);
  if (!run.ok) throw new Refused(failure);
  return run.out;
}

function requireCleanTree() {
  const changes = git(['status', '--porcelain'], 'Could not read the state of this folder with git.');
  if (changes) throw new Refused(`This folder has changes that are not committed:\n${changes}`);
}

function readState() {
  const appJson = readJson('app.json').expo;
  const packageJson = readJson('package.json');
  const { buildNumber } = readJson(NUMBER_PATH);
  // What Expo does with a function exported by app.config.js.
  const resolved = withBuildNumber({ config: structuredClone(appJson) });
  const problems = versionProblems({ appJson, resolved, buildNumber, packageJson, easJson: readJson('eas.json') });
  if (problems.length > 0) throw new Refused(problems.join('\n'));
  return { version: appJson.version as string, current: buildNumber as number };
}

function release(argv: readonly string[]) {
  const unknown = argv.filter((arg) => !SWITCHES.includes(arg));
  if (unknown.length > 0) throw new Refused(`Unknown option ${unknown.join(' ')}. Allowed: ${SWITCHES.join(', ')}.`);
  const dryRun = argv.includes('--dry-run');

  // Everything that can be known in seconds, before the checks that take minutes.
  requireCleanTree();
  const { version, current } = readState();
  git(['fetch', '--quiet', '--tags', 'origin', 'main'], 'Could not fetch main from GitHub.');
  git(
    ['merge-base', '--is-ancestor', 'origin/main', 'HEAD'],
    'This folder does not hold everything on main, so the apps would miss work. Bring main in first.',
  );
  if (!quiet('eas', ['whoami']).ok) throw new Refused('EAS did not confirm a signed-in account. Check the connection, then run: eas login');

  const buildNumber = nextBuildNumber(current, git(['tag', '--list', 'v*'], 'Could not list the release tags.').split('\n'));
  const tag = releaseTag(version, buildNumber);
  const commit = git(['rev-parse', '--short', 'HEAD'], 'Could not identify the commit.');
  const today = new Date();
  const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  const log = addReleaseRow(read(RELEASE_LOG_PATH), { version, buildNumber, commit, date });
  if (log === null) throw new Refused(`${RELEASE_LOG_PATH} no longer has its release table.`);
  const build = ['build', '--platform', 'all', '--profile', 'production', ...argv.filter((arg) => arg !== '--dry-run')];

  say(`Release ${version}, build ${buildNumber} (now ${current}), from commit ${commit}. Running the release checks.`);
  if (!shown('npm', ['run', 'prebuild:release'])) throw new Refused('The release checks failed.');
  requireCleanTree();

  if (dryRun) {
    say('\nDry run: the checks passed. Nothing was changed and no build was started. A real run would:');
    say(`  1. set ${NUMBER_PATH} to ${buildNumber} and add the build to ${RELEASE_LOG_PATH}`);
    say(`  2. commit those two files and tag the commit ${tag}`);
    say(`  3. run: eas ${build.join(' ')}`);
    return;
  }

  writeFileSync(path.join(ROOT, NUMBER_PATH), `${JSON.stringify({ buildNumber }, null, 2)}\n`);
  writeFileSync(path.join(ROOT, RELEASE_LOG_PATH), log);
  const files = [NUMBER_PATH, RELEASE_LOG_PATH];
  if (!quiet('git', ['add', ...files]).ok || !quiet('git', ['commit', '-m', `chore(release): ${version} build ${buildNumber}`]).ok) {
    quiet('git', ['restore', '--staged', '--worktree', ...files]);
    throw new Refused('Git could not commit the new number.');
  }
  git(['tag', '-a', tag, '-m', `Shoonaya ${version} build ${buildNumber}`], `The commit was made but the tag ${tag} was not.`);
  say(`\nCommitted and tagged ${tag}. Starting both builds.`);

  if (!shown('eas', build)) {
    say(`\nA build did not finish. ${tag} is already committed and tagged.`);
    say(`If nothing needs fixing, retry only the platform that failed, from this commit:`);
    say(`  eas build --platform ios --profile production      (or android)`);
    say(`If something needs fixing, commit the fix and run the release again: both apps get the next number.`);
    process.exitCode = 1;
    return;
  }
  say(`\nDone. Nothing was pushed or submitted. To keep the record on GitHub, after the founder's yes:`);
  say(`  git push origin HEAD:main ${tag}`);
}

try {
  release(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof Refused)) throw error;
  console.error(`Nothing was released. ${error.message}`);
  process.exitCode = 1;
}
