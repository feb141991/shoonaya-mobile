import * as Location from 'expo-location';

import { reverseGeocode } from '@/lib/mandali';
import { supabase } from '@/lib/supabase';

// Keeps `profiles.latitude`/`longitude`/`city`/`country` in sync with the
// device's actual GPS position -- the coordinate counterpart to
// lib/timezoneSync.ts's timezone sync. Same root problem: native never
// wrote these columns anywhere (onboarding.tsx doesn't collect them,
// profile.tsx only ever displayed `city` as inert text), so a user whose
// web-side profile also never set them falls back to Ujjain, India for
// every panchang/sunrise calculation (see app/panchang.tsx's
// INITIAL_STATE) while the timezone label shows correctly -- producing a
// "locally-labeled but Ujjain-computed" mismatch.
//
// Unlike timezone, reading GPS requires an OS permission prompt, so this
// can't fire unconditionally on every session the way syncDeviceTimezone
// does. `syncDeviceLocationIfPermitted` only ever reads a position when
// permission is already granted (e.g. previously granted for Tirtha or
// Mandali) -- it never itself prompts. `requestAndSyncDeviceLocation` is
// the one path allowed to prompt, meant to be called from an explicit user
// action (Profile's "Update location" row). `captureDeviceLocation` is a
// third, read-only path for onboarding: it prompts and captures coordinates
// the same way, but never writes -- onboarding's profile row doesn't exist
// yet at that point in the flow, so the caller folds the result into the
// same initial profile write instead of a follow-up `.update()`.

const LOCATION_TIMEOUT_MS = 8000;
const CACHED_LOCATION_MAX_AGE_MS = 2 * 60 * 1000;

let lastSyncedUserId: string | null = null;
let lastSyncedKey: string | null = null;

async function getPosition(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      // eslint-disable-next-line no-restricted-syntax -- this is the limited read every screen uses
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), LOCATION_TIMEOUT_MS);
      }),
    ]);
  } catch {
    return Location.getLastKnownPositionAsync({ maxAge: CACHED_LOCATION_MAX_AGE_MS });
  } finally {
    clearTimeout(timer);
  }
}

// The only way a screen reads the current position. Location.getCurrentPositionAsync has no time limit of its own
// (on Android it can stay pending indefinitely), so calling it directly can leave a spinner on screen for good.
export async function requireDevicePosition(): Promise<Location.LocationObject> {
  const position = await getPosition();
  if (!position) throw new Error('No position available');
  return position;
}

// Why a capture failed. The screen chooses its words from this, never from the English `reason` text.
export type LocationFailureCode = 'permission' | 'no_position' | 'no_city' | 'failed';

export type CapturedLocation = { latitude: number; longitude: number; city: string; country: string | null };

// Requests the OS permission prompt, reads a position, and reverse-geocodes
// it -- but never writes anything. Exists so a caller with no existing
// profile row yet (onboarding, before the profile is first created) can
// still capture real coordinates and fold them into that first write,
// instead of needing a separate `.update()` against a row that doesn't
// exist yet.
export async function captureDeviceLocation(): Promise<
  { ok: true; location: CapturedLocation } | { ok: false; code: LocationFailureCode; reason: string }
> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      return { ok: false, code: 'permission', reason: 'Location permission denied.' };
    }

    const position = await getPosition();
    if (!position) {
      return { ok: false, code: 'no_position', reason: 'Could not get your current location.' };
    }

    const geocoded = await reverseGeocode(position.coords.latitude, position.coords.longitude).catch(() => null);
    if (!geocoded?.city) {
      return { ok: false, code: 'no_city', reason: 'Could not determine your city from that location.' };
    }

    return {
      ok: true,
      location: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        city: geocoded.city,
        country: geocoded.country || null,
      },
    };
  } catch {
    return { ok: false, code: 'failed', reason: 'Location lookup failed. Please try again.' };
  }
}

async function writeLocationIfChanged(
  userId: string,
  lat: number,
  lon: number
): Promise<{ ok: true; city: string } | { ok: false; reason: string }> {
  const geocoded = await reverseGeocode(lat, lon).catch(() => null);
  if (!geocoded?.city) {
    return { ok: false, reason: 'Could not determine your city from that location.' };
  }

  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  if (lastSyncedUserId === userId && lastSyncedKey === key) {
    return { ok: true, city: geocoded.city };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ latitude: lat, longitude: lon, city: geocoded.city, country: geocoded.country || null })
    .eq('id', userId)
    .select('id, latitude, longitude, city, country')
    .single();

  if (error || !data || data.id !== userId ||
      data.latitude !== lat || data.longitude !== lon || data.city !== geocoded.city) {
    return { ok: false, reason: 'Could not save your location. Please try again.' };
  }

  lastSyncedUserId = userId;
  lastSyncedKey = key;
  return { ok: true, city: geocoded.city };
}

// Best-effort, silent -- called unconditionally every authenticated
// session (see app/_layout.tsx, alongside syncDeviceTimezone). Never
// prompts; a denied/undetermined permission is simply a no-op.
export async function syncDeviceLocationIfPermitted(userId: string): Promise<void> {
  if (!userId) return;
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted') return;

    const position = await getPosition();
    if (!position) return;

    await writeLocationIfChanged(userId, position.coords.latitude, position.coords.longitude);
  } catch {
    // Best-effort -- a failed sync just means the profile's location stays
    // whatever it was (Ujjain fallback or a stale value) for a bit longer.
  }
}

// User-initiated -- the only path allowed to trigger the OS permission
// prompt. Returns a result so the calling UI can show success/denial
// feedback, unlike the passive sync above.
export async function requestAndSyncDeviceLocation(
  userId: string
): Promise<{ ok: true; city: string } | { ok: false; reason: string }> {
  if (!userId) return { ok: false, reason: 'Not signed in.' };

  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      return { ok: false, reason: 'Location is off for Shoonaya. Allow it in your phone’s Settings.' };
    }

    const position = await getPosition();
    if (!position) {
      return { ok: false, reason: 'Could not get your current location.' };
    }

    return await writeLocationIfChanged(userId, position.coords.latitude, position.coords.longitude);
  } catch {
    return { ok: false, reason: 'Location lookup failed. Please try again.' };
  }
}
