import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { skyPhaseAt } from '../lib/skyPhase';

const at = (hour: number, minute = 0) => hour * 60 + minute;
// What separates the time from AM/PM: an ordinary space, and the no-break spaces newer Intl data uses.
const SEPARATORS = { space: ' ', 'narrow no-break space (Android)': '\u202f', 'no-break space': '\u00a0' };

describe('the sky phase Panchang shows', () => {
  for (const [name, gap] of Object.entries(SEPARATORS)) {
    it(`follows the real sunset when AM/PM comes after a ${name}`, () => {
      const phase = (nowMin: number) => skyPhaseAt(nowMin, `07:05${gap}AM`, `05:44${gap}PM`);
      assert.equal(phase(at(3)), 'night');
      assert.equal(phase(at(6, 30)), 'predawn');
      assert.equal(phase(at(7, 10)), 'dawn');
      assert.equal(phase(at(10)), 'morning');
      assert.equal(phase(at(13)), 'afternoon');
      assert.equal(phase(at(17, 40)), 'dusk');
      assert.equal(phase(at(19)), 'evening');
      assert.equal(phase(at(22)), 'night');
    });
  }

  it('does not call midday night where the engine has no sunrise or sunset to give', () => {
    assert.equal(skyPhaseAt(at(13), 'Unavailable', 'Unavailable'), 'afternoon');
    assert.equal(skyPhaseAt(at(23), 'Unavailable', 'Unavailable'), 'night');
  });
});
