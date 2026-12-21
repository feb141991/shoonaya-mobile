# Plan: work out the death tithi from the date and time of death

16 December 2026. Asked for by Pt. Prince Sharma, who approved building Step 1 the same day ("Yes, build it"). Step 1 is
being built in the Kutumb build session; Steps 2 and 3 are not approved.

**Update, 20 December 2026.** Pt. Prince Sharma approved Steps 2 and 3 on 17 December. Both are built, not released, and
not checked on a phone. The reminder uses the existing family remembrance setting. A guardian can change the day, which
needs one database column (backend `20261220090000`, not applied). The three open points under "Still to read" were read:
backend `docs/content-reviews/pitru-paksha-family-day-2026-12-17.md`. Not pandit-checked.

## The idea

When a family adds a yearly death anniversary in Kutumb, they must already know the tithi. This adds a helper:
**"Don't know the tithi? Work it out."** The family gives the date and time of death, the app suggests the tithi, the
family confirms it, and it is saved as an ordinary tithi date.

## What the book says

Dharmasindhu, third paricheda (read from a scan, not checked by a pandit):

- The death tithi is the tithi running **at the moment of death**, not the sunrise tithi of that date.
- The yearly anniversary and the Pitru Paksha shraddha are both decided by the **afternoon**.

So a date alone is not enough: for 2016 to 2025 (India time), 97% of dates held two or more tithis.

## What the family does

1. On the death anniversary form, chooses the person (already required), then "Work it out".
2. **Date of death** (the calendar picker).
3. **Time**, one of:
   - the exact time, or
   - a part of that date: early hours (12 am to 6 am), morning (6 am to 12), afternoon (12 to 6 pm), night (6 pm to 12), or
   - "I don't know".
4. **Place** of death (city search). It is used only for the time zone.
5. Sees the answer: month, fortnight and tithi.
   - One tithi fits: "We worked out Margashirsha, bright fortnight, Panchami. Is that what your family follows?"
   - Two fit: both are shown with the time each was running, and the family picks. With a 6 hour part this happens
     about 1 time in 4; with "I don't know", almost always.
   - The exact time is within 30 minutes of a change: both are shown, because recorded times are often rough.
6. Confirms. The form is filled in and saved as today. A tithi the family already follows (from their priest) always
   wins over this suggestion.

## Recommendations

| Point | Recommendation | Why |
|---|---|---|
| Save the date, time and place of death? | **No.** Save only the tithi the family confirms. | Less private data, and no database change. |
| Where to calculate | On the server, with the same engine as every other date. | One set of rules. |
| What to send | Date, time, time zone, month system. No name, no city. | The tithi at a moment is the same everywhere. |
| Pitru Paksha exceptions | Do not ask how the person died. Show the book's cases as a short note and let the family change the day. | Cause of death is sensitive. |

## Steps

**Step 0: finish the current work first.** A separate session is building the afternoon rule for yearly anniversaries
in the same files. Nothing here starts until that has landed.

**Step 1: the helper.** No database change. It can ship as an over-the-air update (no new native module).

- Backend: one calculation function and one route. It reuses `birthLocalToUTC` (local time to instant, including old
  time zones), `computeAstronomy` (tithi) and `getLunarMonth` (month and adhika flag). Signed-in family guardians only.
  Nothing is stored or logged.
- App: a new sheet, `components/kul/KulTithiFromDeathSheet.tsx`, because the form file is near its size limit. It reuses
  `DatePickerField`, `parseTimeOfDay` and `lib/citySearch.ts`. What is typed is dropped when the sheet closes or the
  account changes.

**Step 2: show the family's Pitru Paksha day.** Worked out from the saved tithi: the same tithi number in the Pitru
Paksha fortnight, by the afternoon rule, for either fortnight. On screen only, labelled "confirm with your tradition".
Letting a family change the day needs one new database field. The next Pitru Paksha is in September 2027.

**Step 3: a reminder for that day.** Its own decision, and opt-in like other reminders.

## Pitru Paksha cases the note would list

- A sannyasi: Dvadashi.
- A married woman who died before her husband: Navami instead of her death tithi, while he is living.
- Bhadrapada Purnima is for ancestors above the great-grandfather, not for a death on Purnima.
- Chaturdashi is kept for deaths by weapon. Others who died on Chaturdashi: Dvadashi or Amavasya.
- First year after a parent's death: optional.

## Death in an added (adhika) month (read 16 December, part of Step 1)

The yearly rite is kept in the regular month of that name. In a year when that same month is added again, it is kept in
the added month. Nothing else is done in an added month. The first anniversary, when an added month falls in between,
is counted differently and is not built.

## Settled from the books (22 December 2026)

Read from OCR, not checked by a pandit. The full reading is in the backend repository,
`docs/content-reviews/pitru-paksha-family-day-2026-12-17.md`.

- Death on Purnima or Chaturdashi: Dvadashi, Amavasya or such a tithi. The books name no preference; the app shows
  Amavasya and the family can choose.
- Yearly shraddha inside the fortnight: the Mahalaya goes to another tithi, which is not named; the app shows Amavasya.
- Married woman who died before her husband: Navami is her day while he lives.
- Death in the bright fortnight: the same-named tithi of the fortnight.
- Two days holding the tithi alike: the earlier. Madhava, quoted in the Dharmasindhu, can differ.
- Death by weapon on another tithi: a Chaturdashi rite is also done; the Mahalaya day for the family does not move.

## Tests

- The calculation: one and two candidates, each part of the day, different time zones, old dates, impossible dates,
  a time next to a tithi change, a death in an added month. Each proven to fail when the rule is broken.
- The sheet: rendered tests for choosing, confirming, closing and switching accounts.
- On a phone, light and dark, large text, before calling it done.

## Where things stand today

- The app never asks for a date of death. The database has a column for it, unused.
- Production (16 December): 3 family members, none marked as passed away, so nothing needs moving.
- The rules stay "proposed" until a pandit has checked the pages.

## Decisions for you

1. Build Step 1 after the current work lands?
2. Agree that date, time and place of death are not saved?
3. Is Step 2 wanted before Pitru Paksha 2027?
