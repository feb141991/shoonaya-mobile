# Dharm Veer offline import review — 2026-11-29

## Result

The proposed 365-entry import is not approved for Native publication. Of its
365 biographies, 289 fail the existing 500-word narrative contract. Citation
strings and assigned source tiers do not prove a source has been verified.
Do not expand these entries with unsourced prose or remove the quality test.

The full submitted import is preserved in the named Git stash
`WIP Dharm Veer 365 offline import before content-quality repair`. The
canonical 365-entry JSON remains unchanged in the backend repository.

The active Native roster retains its previous 76 IDs and order, and the
500-word contract. This is a compatibility boundary, not a new declaration
that every legacy quotation, tier or translation has received council review.
The 289 excluded IDs and word counts are in the generated offline manifest.
Their publication still needs sourced editorial work and review.

## Reproducibility

Run `node scripts/content/sync-dharm-veer-offline.mjs` from the Native repo,
then run the same command with `--check`. Supply `--source PATH` when the
backend checkout lives elsewhere. The backend owns canonical text; generated
files are not edited manually. Source and output SHA-256 hashes are recorded.
A change to the existing-ID allowlist requires a separate content review.

The data previously inlined in lib/dharm-veer.ts is now split into four
bounded JSON code modules under lib/data/dharm-veer, following the backend's
code/data layout. All text still ships offline in the JS bundle; moving it
is not a download-size saving. No content is loaded remotely by this change.
Snapshot order is preserved separately so daily rotation does not change.

Tests verify the existing roster, content contracts, localization, output
hashes, regeneration and rejection of missing, duplicate and short entries.
