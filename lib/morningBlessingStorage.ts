import { isSameAppIdentity, getAppIdentity, type AppIdentity } from './appIdentity';
import { readUserScoped, writeUserScoped } from './userScopedStorage';
import type { MorningBlessingContent } from './morningBlessing';

// A single record per account bounds the history; profile changes replace the old context.
const NAME = 'morning_blessing_dismissal_v1';
const serialized = (content: MorningBlessingContent) => JSON.stringify({ version: 1, context: content.contextKey, date: content.date });

export async function readMorningBlessingDismissal(identity: AppIdentity, content: MorningBlessingContent): Promise<boolean> {
  try {
    const value = await readUserScoped(identity, NAME);
    return isSameAppIdentity(identity, getAppIdentity()) && value === serialized(content);
  } catch {
    return false;
  }
}

export async function dismissMorningBlessing(identity: AppIdentity, content: MorningBlessingContent): Promise<boolean> {
  try {
    if (identity.kind !== 'authenticated' || !isSameAppIdentity(identity, getAppIdentity())) return false;
    await writeUserScoped(identity, NAME, serialized(content));
    // The shared store treats storage failure as non-fatal; acknowledge durability only after a read-back.
    return await readMorningBlessingDismissal(identity, content);
  } catch {
    return false;
  }
}
