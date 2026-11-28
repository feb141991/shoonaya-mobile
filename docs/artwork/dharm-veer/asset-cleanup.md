# Existing artwork compression — 2026-11-29 review

The four WebP files replace the repository's existing Arjuna, Chanakya,
Sri Krishna and Sri Rama JPEGs, preserving their 896 × 1200 dimensions.
This change does not create new artwork or establish new rights. Original
art-generation tool and rights clearance are not recorded here; compression
must not be interpreted as a rights review. The WebP files were already in
the working tree; their conversion tool/settings are not recorded.

The four hero images shrink from 4,806,861 to 1,130,234 bytes. The existing
app icon shrinks from 1,667,794 to 474,230 bytes. The two unused Panchatantra
JPEGs are removed; both stories already use their six committed WebP scenes.
The unused splash-icon.png is removed; app.json uses splash-transparent.png.
No remaining runtime reference points to a deleted image.

Asset-format and size-budget tests pass, with the reduced ceilings recorded
in the same change. All four WebPs were opened for visual inspection.
Device light/dark verification remains outstanding: no Android device is
connected and the available iOS simulator failed to boot (POSIX error 22).
No installed-build verification is claimed.
