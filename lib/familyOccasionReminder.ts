// The family birthdays and anniversaries reminder: off until a person turns it on. Its two profile columns come from
// backend migration 20261231100359, so they are read and written on their own: an app running without the migration
// keeps loading every other setting and finishing onboarding.
import type { SupabaseClient } from '@supabase/supabase-js';

type Client = Pick<SupabaseClient, 'from'>;

export type FamilyOccasionSettings =
  | { ready: false }
  | { ready: true; wants: boolean; time: string | null };

export async function readFamilyOccasionSettings(client: Client, userId: string): Promise<FamilyOccasionSettings> {
  const { data, error } = await client
    .from('profiles')
    .select('wants_family_occasion_reminders, family_occasion_time')
    .eq('id', userId)
    .single();
  if (error) {
    // Only "no such column" means "not available yet". Any other failure is thrown: it must not read as "off".
    if (error.code === '42703') return { ready: false };
    throw error;
  }
  const row = data as { wants_family_occasion_reminders?: boolean | null; family_occasion_time?: string | null } | null;
  return { ready: true, wants: row?.wants_family_occasion_reminders === true, time: row?.family_occasion_time ?? null };
}

/** The onboarding choice, saved after the profile so a missing column can never fail onboarding. */
export async function turnOnFamilyOccasionReminder(client: Client, userId: string): Promise<boolean> {
  try {
    const { error } = await client.from('profiles').update({ wants_family_occasion_reminders: true }).eq('id', userId);
    return !error;
  } catch {
    return false;
  }
}
