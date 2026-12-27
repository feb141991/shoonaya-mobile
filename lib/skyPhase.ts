import { parseClockMinutes } from './solarDay';

export type SkyPhase = 'night' | 'predawn' | 'dawn' | 'morning' | 'afternoon' | 'dusk' | 'evening';

// Used only to pick a backdrop when the engine has no sunrise or sunset to give (polar day or night).
const FALLBACK_SUNRISE_MIN = 6 * 60;
const FALLBACK_SUNSET_MIN = 18 * 60;

/**
 * The sky at a minute of the day, from the engine's own sunrise and sunset text.
 * That text comes from Intl: newer Android puts a narrow no-break space (U+202F) before AM/PM, so it is read
 * with the shared clock parser and never split on an ordinary space (AGENTS.md section 59).
 */
export function skyPhaseAt(nowMin: number, sunrise: string, sunset: string): SkyPhase {
  const sunriseMin = parseClockMinutes(sunrise) ?? FALLBACK_SUNRISE_MIN;
  const sunsetMin = parseClockMinutes(sunset) ?? FALLBACK_SUNSET_MIN;
  if (nowMin < sunriseMin - 60) return 'night';
  if (nowMin < sunriseMin - 15) return 'predawn';
  if (nowMin < sunriseMin + 45) return 'dawn';
  if (nowMin < (sunriseMin + sunsetMin) / 2) return 'morning';
  if (nowMin < sunsetMin - 45) return 'afternoon';
  if (nowMin < sunsetMin + 45) return 'dusk';
  if (nowMin < sunsetMin + 120) return 'evening';
  return 'night';
}
