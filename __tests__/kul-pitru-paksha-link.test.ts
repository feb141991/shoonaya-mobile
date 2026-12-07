import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

// The event form lives in the hub's Home section, which was split out of the screen (AGENTS.md section 32).
const homeSource = fs.readFileSync(path.join(process.cwd(), 'components/kul/KulHomeSection.tsx'), 'utf8');
// Every file that holds a piece of the Kutumb screen, for the wrong-copy check below.
const kulPieces = [
  fs.readFileSync(path.join(process.cwd(), 'app/kul.tsx'), 'utf8'),
  ...fs
    .readdirSync(path.join(process.cwd(), 'components/kul'))
    .filter((name) => /^Kul.*\.tsx$/.test(name))
    .map((name) => fs.readFileSync(path.join(process.cwd(), 'components/kul', name), 'utf8')),
];

// The link must sit inside the top-level death_anniversary block, before
// the "Calendar type" chooser -- not nested inside the lunar-tithi branch,
// or a family entering a civil-date remembrance would never see it.
// (Indentation changed when the section moved, so the block is found by its text, not by its spaces.)
const deathAnniversaryStart = homeSource.search(/\{eventType === "death_anniversary" \? \(\s*<>/);
const calendarTypeAt = homeSource.indexOf('Calendar type');
const deathAnniversaryBlock = homeSource.slice(deathAnniversaryStart, calendarTypeAt);

test('the Pitru Paksha link sits in the death_anniversary block, before the calendar-type chooser', () => {
  assert.ok(deathAnniversaryStart >= 0, 'could not find the start of the death_anniversary block');
  // A missing end anchor would make slice() run to the end of the file and pass for the wrong reason.
  assert.ok(calendarTypeAt > deathAnniversaryStart, 'the "Calendar type" chooser must come after the death_anniversary block');
  assert.ok(deathAnniversaryBlock.length > 0, 'could not locate the death_anniversary block before "Calendar type"');
  assert.match(deathAnniversaryBlock, /router\.push\("\/festival\/pitru-paksha"\)/);
});

test('the link and its accessibility label name the Hindu tradition explicitly, not a wrong section name', () => {
  assert.match(deathAnniversaryBlock, /Hindu Pitru Paksha remembrance guidance/);
  // Regression guard for the specific wrong copy this replaced.
  for (const piece of kulPieces) assert.ok(!piece.includes('in Pathshala'), 'destination is /festival/pitru-paksha, not Pathshala');
});

test('the link is not nested inside the lunar-tithi-only branch', () => {
  const tithiOnlyStart = homeSource.indexOf('eventDateSystem === "gregorian" ? (');
  assert.ok(tithiOnlyStart >= 0, 'could not find the gregorian/tithi branch');
  const tithiOnlyBlock = homeSource.slice(tithiOnlyStart, homeSource.indexOf('Lunar month'));
  assert.ok(tithiOnlyBlock.length > 0, 'could not locate the lunar-tithi branch');
  assert.ok(
    !tithiOnlyBlock.includes('/festival/pitru-paksha'),
    'the link must not be gated behind eventDateSystem !== "gregorian" -- a civil-date remembrance needs it too',
  );
});
