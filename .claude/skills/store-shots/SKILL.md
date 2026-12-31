---
name: store-shots
description: Build Shoonaya's App Store screenshot set in the founder-approved style (gold headline, tilted phone, real pieces of the screen lifted out, the app's own art) from real simulator captures, plus the App Store header and search picture. Use for "store shots", "store screenshots", "ASO previews", "app previews with headings", "store header", "search results picture", "creative assets", or to redo one of them after a screen changes.
---

# Store shots

The style the founder approved on 2026-12-31 ("this is the nice i like this style"), as one data file and one script.

```
swift .claude/skills/store-shots/compose.swift                 # all screens in shots.json
swift .claude/skills/store-shots/compose.swift 02-panchang     # only the named ones
```

Run from the repository root. Output is 1320x2868 PNG with no alpha (iPhone large display) in the folder `shots.json`
names as `out`. The folder is git-ignored.

## Steps

1. **Captures.** One real capture per screen, 1320x2868 (iPhone 17 Pro Max), in the `captures` folder, under the names
   in `shots.json`. Set the clean status bar first:
   `xcrun simctl status_bar <udid> override --time "9:41" --batteryState discharging --batteryLevel 100 --cellularBars 4 --wifiBars 3`
   and clear it after. No developer overlay, redbox or tutorial tip in the picture.
   - The simulator is often signed into a real account. Never tap a control that saves. Never capture a family name,
     an invite code, or other people's posts.
   - Check which session is driving the simulator before you take it over.
   - Another session's uncommitted work may be what Metro is serving. Never edit a served file.
   - Capture Home, and anything else that shows a name, photo or mood, as a **guest** on a separate simulator: "Explore
     as a guest" makes no account. Install the same app from the signed-in simulator, serve it from a Metro on another
     port, set the greeting's time of day with `SIMCTL_CHILD_TZ=<zone>` at launch, skip the first-visit tip and pick a
     backdrop. A signed-in Dharm Veer story records a reading after 30 seconds; a guest's stays on the device.
   - If a capture has the black island drawn and the others do not, take it again with `--mask=ignored`.
2. **shots.json.** For each screen: title, one-liner, background, and what to lift out. Apple takes at most ten
   screenshots for a device size, so `01` to `10` are the set and higher numbers are spares.
3. **Build**, then open every output at full size. A lifted card must not cut through a line of text, hide a heading,
   or leave half of its own original showing beside it.
4. **Report** paths, size, that the sources are real captures, and every item under "Say so" that applies.

## shots.json

| Field | Meaning |
|---|---|
| `statusReference` | a light-screen capture with the 9:41 bar; its glyphs are reused |
| `statusBar` | `keep`; `light` for a dark screen with black glyphs; `replace` for a capture showing another time |
| `background` | `cover` (portrait art, with `top` and `bottom` shade), or `layer` (wide art with `scale`, `focusX`, `fade`, `from`, `to`) |
| `cards[].crop` | `[x, y, width, height]` in capture pixels. The card is that region of the same capture, nothing redrawn |
| `cards[]` other | `scale` (0.86 is about 1.25x the phone), `corner`, `pad`, `shift` from its original, or `center`; `roll`; `round` |
| `props[]` | `art`, `center`, `size`, `flip`, `glow`, `knockoutWhite` |

Coordinates for `center` and `shift` are canvas pixels from the top left.

## Rules

- Scale every picture by one factor. Never stretch: the founder spotted it at once ("the diya feels stretched").
- Cards hold real pixels of the captured screen. No redrawn, invented or edited app content.
- Props are `diya-bronze` or `mala` (with `knockoutWhite`) from `assets/relics/`, or the app's clay art for that
  feature from `assets/icons/` (`dharmveer`, `quiz`). Most other relics are flat emoji-style art, and some are not
  what their names say (`shankha-conch` is an oyster, `krishna-flute` is music notes). Open a file before using it.
  No prop is better than a wrong one.
- `cards[].motionDy` is read only by the moving search picture (`store-v3/creative/motion/motion.swift`, not part of
  this skill).
- When a card is one of the app's own cards, crop to its exact edges and set `corner` to its radius in capture pixels
  (72 to 96). A loose crop shows a second outline inside the gold one.
- A wide card tilts with the phone (`roll` between 0 and 2.6). Tilting it the other way lifts one corner off its
  original and cuts the line above. Small cards may counter-tilt.
- Do not change approved headlines or one-liners without asking.
- New painted scenes need an image generator: the founder's own tool, or a paid one only with a yes.

## Header and search picture

The "Ivory morning" look, chosen by the founder on 2026-12-31 over midnight gold and night on the ghats.

```
swift .claude/skills/store-shots/creative.swift           # header-3840x1646.png and search-3840x2560.png
swift .claude/skills/store-shots/creative.swift guides    # also check copies with Apple's safe areas drawn
```

The words, captures, background, lifted cards and output folder are in the `creative` block of `shots.json`. Phones, art
and text positions are in the script. After any change, run with `guides`: the brand and headline must sit inside the
green box (header 1646x661 at 1097,493; search 2168x1030 at 836,765). Phones outside it can be cropped on some devices.

- Apple's sizes and safe areas, read 2026-12-31. PNG, no alpha. No prices, web addresses or awards, and nothing that
  goes out of date: capture Panchang again if the date in the picture is old.
- A lamp or mala must not leave part of a word or a button showing from behind it. Zoom in and look.
- The header's right phone is the Japa screen with the Gayatri mantra, a Hindu practice. Change `creative.side` if the
  header should not lean to one tradition.
- Uploading is the founder's step: App Store Connect, the app, Asset Library, +, Upload Creative Assets.

## Say so

Call the set a design preview, not ready for the store, while any of these is true: a placeholder or demo content is
visible, third-party logos or thumbnails are visible, a capture shows an old build, private data is visible, or the
device class is not one the store accepts.
