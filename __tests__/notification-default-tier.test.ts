import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT_NOTIFICATION_CATEGORY_CHOICES, NOTIFICATION_CHOICE_KEYS, getNotificationPersistencePayload } from '../lib/onboarding-contract';

// Founder decision 2026-11-12: every reminder is ON for a new profile except Brahma Muhurta, which stays an
// opt-in. Founder decision 2026-12-24: family birthdays & anniversaries is off until turned on too. Onboarding shows
// each as its own choice (AGENTS.md rule 19); Settings must agree when a profile value is missing, or it would show
// an opt-in as ON while the database says OFF.
const OPT_IN_CHOICES = ['brahmaMuhurta', 'familyOccasions'];
const OPT_IN_COLUMNS = ['wants_brahma_muhurta_reminders', 'wants_family_occasion_reminders'];

describe('notification default tier', () => {
  it('onboarding starts every category on except the two opt-ins', () => {
    for (const key of NOTIFICATION_CHOICE_KEYS) {
      assert.equal(DEFAULT_NOTIFICATION_CATEGORY_CHOICES[key], !OPT_IN_CHOICES.includes(key), key);
    }
    const payload = getNotificationPersistencePayload(DEFAULT_NOTIFICATION_CATEGORY_CHOICES) as Record<string, unknown>;
    const off = Object.entries(payload).filter(([k, v]) => typeof v === 'boolean' && v === false).map(([k]) => k);
    assert.deepEqual(off, ['wants_brahma_muhurta_reminders']);
    // Not written as false either: the column's own default is off.
    assert.equal('wants_family_occasion_reminders' in payload, false);
  });

  it('writes the older Nitya column equal to the one the dispatcher reads', () => {
    for (const nitya of [true, false]) {
      const p = getNotificationPersistencePayload({ ...DEFAULT_NOTIFICATION_CATEGORY_CHOICES, nitya }) as Record<string, unknown>;
      assert.equal(p.nitya_reminder_enabled, nitya);
      assert.equal(p.nitya_reminder_enabled, p.wants_nitya_reminders);
    }
  });

  it('Settings falls back to the same tier when a profile value is missing', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'settings', 'detail-screen.tsx'), 'utf8');
    const block = src.slice(src.indexOf('const INITIAL_SETTINGS'), src.indexOf('app_language:', src.indexOf('const INITIAL_SETTINGS')));
    const flags = [...block.matchAll(/^\s*((?:wants_\w+|\w+_reminder_enabled)):\s*(true|false),/gm)].map((m) => [m[1], m[2]]);
    assert.ok(flags.length === 18, 'all 18 reminder flags Native shows are listed');
    for (const [key, value] of flags) {
      assert.equal(value, OPT_IN_COLUMNS.includes(key) ? 'false' : 'true', `${key} fallback`);
    }
  });
});
