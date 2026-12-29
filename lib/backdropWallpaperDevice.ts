import { Asset } from 'expo-asset';
import * as MediaLibrary from 'expo-media-library/legacy';

import { saveBackdropWith, type SaveBackdropResult, type WallpaperSource } from './backdropWallpaper';

/** The device half of lib/backdropWallpaper.ts: Photos permission, expo-asset's copy of the artwork, and the save. */
export function saveBackdropToPhotos(source: WallpaperSource | undefined): Promise<SaveBackdropResult> {
  return saveBackdropWith(
    {
      requestWriteAccess: async () => {
        const answer = await MediaLibrary.requestPermissionsAsync(true);
        return { granted: answer.granted, canAskAgain: answer.canAskAgain };
      },
      resolveLocalUri: async (picture) => {
        const asset = typeof picture === 'number' ? Asset.fromModule(picture) : Asset.fromURI(picture.uri);
        await asset.downloadAsync();
        return asset.localUri;
      },
      saveToPhotos: (localUri) => MediaLibrary.saveToLibraryAsync(localUri),
    },
    source,
  );
}
