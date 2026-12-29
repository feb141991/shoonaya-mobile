import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pluginOptions } from './helpers/appConfig';
import { saveBackdropWith, WALLPAPER_MESSAGES, type SaveBackdropDeps } from '../lib/backdropWallpaper';

function device(over: Partial<SaveBackdropDeps> = {}) {
  const log: string[] = [];
  const deps: SaveBackdropDeps = {
    requestWriteAccess: async () => { log.push('ask'); return { granted: true, canAskAgain: true }; },
    resolveLocalUri: async () => { log.push('resolve'); return 'file:///cache/art.webp'; },
    saveToPhotos: async (uri) => { log.push(`save ${uri}`); },
    ...over,
  };
  return { deps, log };
}

describe('save a backdrop to Photos', () => {
  it('asks the system first, then resolves the artwork, then saves it', async () => {
    const { deps, log } = device();
    assert.equal(await saveBackdropWith(deps, 12), 'saved');
    assert.deepEqual(log, ['ask', 'resolve', 'save file:///cache/art.webp']);
  });
  it('touches no file and saves nothing when access is refused', async () => {
    for (const [canAskAgain, expected] of [[true, 'denied_can_ask_again'], [false, 'denied']] as const) {
      const { deps, log } = device({ requestWriteAccess: async () => { log.push('ask'); return { granted: false, canAskAgain }; } });
      assert.equal(await saveBackdropWith(deps, 12), expected);
      assert.deepEqual(log, ['ask']);
    }
  });
  it('fails without saving when the artwork has no usable local file or extension', async () => {
    for (const uri of [null, '', 'https://x/y.png', 'file:///cache/noextension']) {
      const { deps, log } = device({ resolveLocalUri: async () => uri });
      assert.equal(await saveBackdropWith(deps, { uri: 'https://x/y.png' }), 'failed', String(uri));
      assert.ok(!log.some((entry) => entry.startsWith('save')));
    }
  });
  it('turns any thrown error into a plain failure and never carries its text', async () => {
    const { deps } = device({ saveToPhotos: async () => { throw new Error('SQLSTATE secret detail'); } });
    const result = await saveBackdropWith(deps, 12);
    assert.equal(result, 'failed');
    assert.doesNotMatch(JSON.stringify(WALLPAPER_MESSAGES), /SQLSTATE|secret/);
  });
  it('does nothing for a backdrop that has no picture', async () => {
    const { deps, log } = device();
    assert.equal(await saveBackdropWith(deps, undefined), 'failed');
    assert.deepEqual(log, []);
  });
});

describe('what the wallpaper save may do (AGENTS.md sections 25 and 46)', () => {
  it('is configured to ask for no read permission on either platform', () => {
    const options = pluginOptions('expo-media-library');
    assert.equal(options.photosPermission, false);
    assert.deepEqual(options.granularPermissions, ['photo']);
  });
});
