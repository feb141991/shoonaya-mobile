/**
 * Publishes an over-the-air update with the settings of the eas.json profile that owns the channel.
 *
 *   npm run eas:update -- --channel production --message "<message>"
 *
 * It bundles into a new temporary folder, checks what the bundles hold, and uploads only those.
 * Why not `eas update` directly: see lib/updatePublish.ts and AGENTS.md section 50.
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { UpdateRefused, bundleProblems, planUpdatePublish, type EasJson, type Platform, type UpdatePlan } from '../lib/updatePublish';

const ROOT = path.join(__dirname, '..');

function refuse(reason: string) {
  console.error(`Nothing was published. ${reason}`);
  process.exitCode = 1;
}

function run(command: string, args: string[], plan: UpdatePlan): number {
  const result = spawnSync(command, args, { cwd: ROOT, env: plan.env as NodeJS.ProcessEnv, stdio: 'inherit' });
  if (result.error) console.error(`Could not run ${command}: ${result.error.message}`);
  return result.status ?? 1;
}

function readBundles(folder: string, platforms: Platform[]) {
  const metadata = JSON.parse(readFileSync(path.join(folder, 'metadata.json'), 'utf8')) as {
    fileMetadata: Partial<Record<Platform, { bundle: string }>>;
  };
  return Object.fromEntries(
    platforms.flatMap((platform) => {
      const file = metadata.fileMetadata[platform]?.bundle;
      return file ? [[platform, readFileSync(path.join(folder, file))]] : [];
    }),
  );
}

function main() {
  let plan: UpdatePlan;
  try {
    const easJson = JSON.parse(readFileSync(path.join(ROOT, 'eas.json'), 'utf8')) as EasJson;
    plan = planUpdatePublish(easJson, process.argv.slice(2), process.env);
  } catch (error) {
    if (!(error instanceof UpdateRefused)) throw error;
    return refuse(error.message);
  }

  process.stdout.write(
    `Publishing to channel "${plan.channel}" with the settings of eas.json profile "${plan.profiles.join('", "')}".\n` +
      `Settings used: ${plan.settingNames.join(', ')}. Local .env files and EAS server settings are not used.\n`,
  );

  const folder = mkdtempSync(path.join(tmpdir(), 'shoonaya-update-'));
  if (run('expo', plan.bundleArgs(folder), plan) !== 0) return refuse('The app could not be bundled.');

  const problems = bundleProblems(plan, readBundles(folder, plan.platforms));
  if (problems.length > 0) return refuse(`The bundle check failed: ${problems.join('; ')}.`);
  process.stdout.write(`Checked: the ${plan.platforms.join(' and ')} bundles hold the "${plan.channel}" settings (kept in ${folder}).\n`);

  process.exitCode = run('eas', plan.uploadArgs(folder), plan);
}

main();
