import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePanchang } from '@sangam/panchang-engine';

/**
 * The Vikram Samvat year on Home and the Panchang screen begins on the day of Chaitra Shukla Pratipada, as the website
 * shows it, not at the moment of the new moon before it (the rule and its source are with vikramSamvatYear in the
 * engine). Engine 0.2.6 turned it a day early in most years.
 */
function year(civilDate: string, clock = '12:00'): number {
  const instant = new Date(`${civilDate}T${clock}:00+05:30`);
  return calculatePanchang(instant, 23.1765, 75.7885, 'Asia/Kolkata').samvatYear;
}

describe('the Vikram Samvat year the app shows at Ujjain', () => {
  it('waits for the day of the Pratipada', () => {
    assert.equal(year('2028-03-26'), 2084);
    assert.equal(year('2028-03-26', '20:00'), 2084);
    assert.equal(year('2028-03-27'), 2085);
  });

  it('turns in the added Chaitra of 2029, a month before the regular one', () => {
    assert.equal(year('2029-03-15'), 2085);
    assert.equal(year('2029-03-16'), 2086);
    assert.equal(year('2029-04-14'), 2086);
  });

  it('takes the earlier day in 2026, when no sunrise holds the Pratipada', () => {
    assert.equal(year('2026-03-18'), 2082);
    assert.equal(year('2026-03-19'), 2083);
  });
});
