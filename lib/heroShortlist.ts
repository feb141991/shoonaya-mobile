/**
 * Which Home backdrops are offered in the picker and used by the daily rotation.
 *
 * Home writes its greeting on the left, so a picture belongs here when its subject stands on the right (founder decision,
 * 2026-12-27). No Jain or Buddhist picture is composed that way yet; four of each are kept until there is art that is.
 * The other pictures stay in the app: somebody who already chose one keeps it.
 */
const SHORTLIST: ReadonlySet<string> = new Set([
  'krishna-sacred-pichwai',
  'krishna-cosmic-flute',
  'shiva-sacred-fresco',
  'shiva-golden-silhouette',
  'hindu-default',
  'pradosh-vrat-shiva',
  'vaikunta-ekadashi-dvaram',
  'anant-chaturdashi-shesha',
  'onam-kerala-dawn',
  'dev-deepawali-varanasi',
  'sikh-guru-ram-das',
  'sikh-guru-arjan-dev-shaheedi',
  'jain-samavasarana-assembly',
  'jain-palitana-shatrunjaya',
  'jain-mahavir-meditation',
  'jain-derasar-garbhagriha',
  'buddhist-bodhi-tree-dhyana',
  'buddhist-gompa-butter-lamps',
  'buddhist-himalayan-monastery',
  'buddhist-mandala-lotus-buddha',
]);

type PickerTheme = { id: string; heroImage: string; traditions?: string[] };

export function isShortlistedHero(id: string): boolean {
  return SHORTLIST.has(id);
}

/** The server lists the app's own pictures again under festival names; anything else was uploaded on the admin page. */
function isStockPicture(theme: PickerTheme): boolean {
  return theme.heroImage.includes('/assets/images/heroes/');
}

/**
 * The pictures to offer: the shortlist, then admin uploads. A picture chosen before the list was shortened is offered
 * too, first, so the person can still see which one is theirs.
 */
export function heroPickerThemes<T extends PickerTheme>(
  fetched: readonly T[],
  bundled: readonly T[],
  tradition: string,
  selectedId: string | null,
): T[] {
  // A guest, or anybody who has not chosen a tradition, matches no picture; they are offered every tradition's.
  const hasTradition = bundled.some((theme) => theme.traditions?.includes(tradition));
  const forTradition = (theme: T) => !hasTradition || !theme.traditions?.length || theme.traditions.includes(tradition);
  const offered = [
    ...bundled.filter((theme) => forTradition(theme) && isShortlistedHero(theme.id)),
    ...fetched.filter((theme) => !isStockPicture(theme)),
  ];
  const unique = offered.filter((theme, index) => offered.findIndex((other) => other.id === theme.id) === index);
  if (!selectedId || unique.some((theme) => theme.id === selectedId)) return unique;
  const chosen = [...bundled, ...fetched].find((theme) => theme.id === selectedId);
  return chosen ? [chosen, ...unique] : unique;
}
