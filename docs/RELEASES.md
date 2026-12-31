# Releases

One row for every store build of the two apps, newest first. `npm run release:store` adds the row (AGENTS.md section 56).

- **Build**: the number both stores receive (iOS `buildNumber`, Android `versionCode`).
- **Commit**: the code the build was made from. The tag `v<version>+<build>` is that commit plus the new number and its row here.
- **Updates published**: over-the-air update groups published after this build. Add one after every `npm run eas:update`.
  An update reaches every install with the same version, so all builds of that version receive it.
- **Store status**: the command writes "build started". Replace it by hand with what App Store Connect and Play Console show.

| Version | Build | Commit | Date | Updates published | Store status |
|---|---|---|---|---|---|
| 1.0.0 | 102 | 16140ac | 2027-01-01 | `85e46198` (32d7fd3, 1 Jan) | build started |
| 1.0.0 | 101 | 577a5c2 | 2026-12-28 | `85e46198` (32d7fd3, 1 Jan) | build started |
| 1.0.0 | iOS 45, Android 54 | d1dd48a | 2026-12-10 | `da050741` (1920554, 17 Dec), `4f2cddee` (8ded9dd, 21 Dec), `85136b6c` (f878842, 21 Dec), `cd26a247` (4ee0061, 22 Dec), `31a85eef` (fc13c7d, 22 Dec), `52e704ba` (82e16c3, 23 Dec), `0dde3e82` (1b18f87, 23 Dec), `72400c98` (78393f9, 28 Dec), `85e46198` (32d7fd3, 1 Jan) | not checked |

`78393f9` is main's `81b9f33` without `9ad10e1`. From `9ad10e1` on, main holds newer native Expo parts than the 1.0.0 builds: never
publish a 1.0.0 update from it. Start from `32d7fd3` (`78393f9` plus the brand lines of 1 January 2027), whose lock file matches those builds, until a new version is in the stores.

The row above was filled from EAS on 2026-12-24. Earlier builds are listed by `eas build:list`. Up to build 45 and 54, EAS
raised a separate number for each platform; from 101 on, both apps share one.

## Cutting a store build

Each step that leaves this computer needs the founder's yes.

1. Only if the version is to change: set it in both `app.json` (`expo.version`) and `package.json`, run
   `npm install --package-lock-only`, and commit. Updates then go to the new version only, so phones still on the old
   version stop receiving them.
2. `npm run release:store -- --dry-run` runs every check and changes nothing.
3. `npm run release:store` raises the number, commits, tags and starts both builds. Add `-- --no-wait` to return without
   waiting for the EAS queue.
4. Submit both builds to the stores. The command does not submit and does not push.
5. Once both stores show the new version live, set `NATIVE_APP_LATEST_VERSION` on the website (Vercel). Until then the app
   does not ask older installs to update.
