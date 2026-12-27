import assert from 'node:assert/strict';
import { it } from 'node:test';

import { GUEST_SHLOKAS } from '../lib/guestShlokas';

// Annie Besant, The Bhagavad-Gita, 4th edition (1922), Discourse 2 verse 47, copied from Wikisource (revision 9206900).
// The wording it replaced followed a modern copyrighted translation and is deliberately not reproduced here.
const BESANT_2_47 =
  'Thy business is with the action only, never with its fruits; so let not the fruit of action be thy motive, nor be thou to inaction attached.';

it('the guest Gita verse is Besant 2.47 verbatim and names the translator', () => {
  assert.equal(GUEST_SHLOKAS.hindu.label, 'Gita 2.47');
  assert.equal(GUEST_SHLOKAS.hindu.meaning, BESANT_2_47);
  assert.equal(GUEST_SHLOKAS.hindu.source, 'Bhagavad Gita (tr. Annie Besant)');
  assert.match(GUEST_SHLOKAS.hindu.transliteration, /kadācana/);
});
