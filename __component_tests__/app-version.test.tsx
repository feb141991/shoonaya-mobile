/**
 * The build number the app shows and reports is the installed app's own (AGENTS.md section 56). While an
 * over-the-air update runs, `Constants.expoConfig` is the publisher's config, which can name a newer build.
 */
import { describe, expect, it, jest } from '@jest/globals';

type Version = typeof import('@/lib/appVersion');

function load(native: { nativeApplicationVersion: string | null; nativeBuildVersion: string | null }): Version {
  let loaded: Version | undefined;
  jest.isolateModules(() => {
    jest.doMock('expo-application', () => native);
    jest.doMock('expo-constants', () => ({
      __esModule: true,
      default: { expoConfig: { version: '1.1.0', ios: { buildNumber: '130' }, android: { versionCode: 130 } } },
    }));
    jest.doMock('expo-updates', () => ({ isEnabled: true, updateId: 'abcdef12-3456-7890-abcd-ef1234567890', isEmbeddedLaunch: false }));
    loaded = jest.requireActual<Version>('@/lib/appVersion');
  });
  return loaded as Version;
}

describe('the installed version and build number', () => {
  it('come from the app, not from the config an over-the-air update carries', () => {
    const version = load({ nativeApplicationVersion: '1.1.0', nativeBuildVersion: '101' });
    expect(version.APP_BUILD_NUMBER).toBe('101');
    expect(version.APP_VERSION_LABEL).toBe('v1.1.0 (101)');
    expect(version.APP_RELEASE_ID).toBe('1.1.0+101.ota.abcdef12');
  });

  it('leave the build number out, rather than borrow the config’s, when the app cannot say', () => {
    const version = load({ nativeApplicationVersion: null, nativeBuildVersion: null });
    expect(version.APP_VERSION).toBe('1.1.0');
    expect(version.APP_BUILD_NUMBER).toBe('');
    expect(version.APP_RELEASE_ID).toBe('1.1.0+ota.abcdef12');
  });
});
