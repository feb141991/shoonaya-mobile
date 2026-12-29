import { BUNDLED_HERO_THEMES, LOCAL_HERO_ASSETS, resolveAutoRotatedHeroTheme, type HeroPick } from './heroPreference';
import { parseObjectPosition } from './heroContentLayout';

// The picture behind a hub screen's header. It follows Home: the person's own pick if it suits their tradition,
// otherwise that tradition's picture of the day. Everything bundled, so no request is made and nothing new ships.

export type HeroBackdrop = {
  source: number | { uri: string };
  contentPosition?: { left: string; top: string };
};

export function resolveHeroBackdrop(pick: HeroPick | null, tradition: string, date: Date = new Date()): HeroBackdrop | null {
  const picked = pick ? BUNDLED_HERO_THEMES.find((theme) => theme.id === pick.id) : undefined;
  // A picture picked under another tradition is not carried over (Home drops it for the same reason).
  const suitsTradition = !picked?.traditions?.length || picked.traditions.includes(tradition);

  if (pick && suitsTradition) {
    const source = LOCAL_HERO_ASSETS[pick.id] ?? (pick.imageUrl ? { uri: pick.imageUrl } : null);
    if (source) return { source, contentPosition: parseObjectPosition(picked?.objectPosition ?? pick.objectPosition) };
  }

  const today = resolveAutoRotatedHeroTheme(tradition, date);
  if (!today || !LOCAL_HERO_ASSETS[today.id]) return null;
  return { source: LOCAL_HERO_ASSETS[today.id], contentPosition: parseObjectPosition(today.objectPosition) };
}
