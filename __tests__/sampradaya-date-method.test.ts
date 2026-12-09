import assert from 'node:assert/strict';
import test from 'node:test';

import { sampradayaDateMethodNote, toSampradayaOption } from '../lib/sampradayaDateMethod';

// Decision 2026-12-08: a sampradaya choice says whose festival dates it sees, and
// one with no method of its own says its tradition's calendar may differ. The
// method comes from the server; the app never guesses it.

test('a choice the server marks Vaishnava says it sees the Vaishnava date', () => {
  const option = toSampradayaOption({ key: 'iskcon', label_en: 'ISKCON / Gaudiya', date_method: 'vaishnava', date_method_is_fallback: false });
  const note = sampradayaDateMethodNote(option);
  assert.match(note ?? '', /Vaishnava date\.$/);
  assert.doesNotMatch(note ?? '', /may differ/);
});

test('a choice with its own Smarta method gets no "may differ" warning', () => {
  const note = sampradayaDateMethodNote(toSampradayaOption({ key: 'shaiva', label_en: 'Shaiva', date_method: 'smarta' }));
  assert.match(note ?? '', /Smarta date\.$/);
});

test('a choice using the Smarta fallback says its own calendar may differ', () => {
  const note = sampradayaDateMethodNote(toSampradayaOption({ key: 'arya_samaj', label_en: 'Arya Samaj', date_method: 'smarta', date_method_is_fallback: true }));
  assert.match(note ?? '', /Smarta date\. Your tradition’s own calendar may differ\.$/);
});

test('nothing is said when the server sent no method (offline, older server, unknown value)', () => {
  assert.equal(sampradayaDateMethodNote(toSampradayaOption({ key: 'vaishnava', label_en: 'Vaishnava' })), null);
  assert.equal(sampradayaDateMethodNote(toSampradayaOption({ key: 'x', label_en: 'X', date_method: 'gaudiya' as never })), null);
  assert.equal(sampradayaDateMethodNote(toSampradayaOption({ key: 'x', label_en: 'X', date_method: null, date_method_is_fallback: true })), null);
  assert.equal(sampradayaDateMethodNote(undefined), null);
});

test('the option keeps its value and label', () => {
  assert.deepEqual(toSampradayaOption({ key: 'smarta', label_en: '' }), {
    value: 'smarta', label: 'smarta', dateMethod: null, dateMethodIsFallback: false,
  });
});
