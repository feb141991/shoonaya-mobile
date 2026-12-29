/**
 * "Save to Photos" for a Sanctuary backdrop, so the person can set it as their phone wallpaper from the system's own Photos
 * settings. Neither iOS nor Android lets an app set the wallpaper itself.
 *
 * Rules (AGENTS.md sections 46 and 25): the person taps a button made for this, so the system permission request may follow
 * it directly: there is no message of ours in front of it, and none that can be cancelled. Only write access is asked for, never
 * read access to the photo library. After a refusal the answer says how to turn access on and offers Settings. The picture is
 * public artwork, resolved through expo-asset's own store, so this module writes no file of its own into the cache.
 */
export type WallpaperSource = number | { uri: string };

export type SaveBackdropResult = 'saved' | 'denied' | 'denied_can_ask_again' | 'failed';

export type SaveBackdropDeps = {
  /** Asks for write-only access to Photos. Resolves with what the system answered. */
  requestWriteAccess: () => Promise<{ granted: boolean; canAskAgain: boolean }>;
  /** Makes the artwork a local file with an extension and returns its file:// uri. */
  resolveLocalUri: (source: WallpaperSource) => Promise<string | null>;
  saveToPhotos: (localUri: string) => Promise<void>;
};

export async function saveBackdropWith(deps: SaveBackdropDeps, source: WallpaperSource | undefined): Promise<SaveBackdropResult> {
  if (source === undefined) return 'failed';
  try {
    const access = await deps.requestWriteAccess();
    if (!access.granted) return access.canAskAgain ? 'denied_can_ask_again' : 'denied';
    const localUri = await deps.resolveLocalUri(source);
    if (!localUri || !/^file:\/\/.+\.[a-z0-9]{2,5}$/i.test(localUri)) return 'failed';
    await deps.saveToPhotos(localUri);
    return 'saved';
  } catch {
    return 'failed';
  }
}

export const WALLPAPER_MESSAGES = {
  saved: { title: 'Saved to Photos', body: 'To use it as your wallpaper, open Photos, choose the picture, and set it as wallpaper from the share menu. On Android, open Settings, then Wallpaper.' },
  denied: { title: 'Photos access is off', body: 'To save this backdrop, allow Shoonaya to add photos in your phone’s Settings.' },
  denied_can_ask_again: { title: 'Photos access is off', body: 'Tap Save to Photos again and choose Allow to add this backdrop to your photos.' },
  failed: { title: 'Could not save the backdrop', body: 'Please try again.' },
} as const;
