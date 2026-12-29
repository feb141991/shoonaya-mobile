import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSteps,
  getActiveSteps,
  stepEyebrow,
  getNotificationPersistencePayload,
  buildOnboardingProfilePayload,
  getMarketingConsentPayload,
  getOnboardingReadyPracticeCta,
  getPermissionRecoveryAction,
  computePushNotificationEligibility,
  computeFinalNotificationState,
  DEFAULT_NOTIFICATION_CATEGORY_CHOICES,
  NO_NOTIFICATION_CATEGORY_CHOICES,
  NOTIFICATION_CHOICE_KEYS,
  hasAnyNotificationChoice,
  readNotificationChoices,
  type NotificationChoiceKey,
  type Step,
  type TraditionKey,
  type NotificationChoice,
  type NotificationCategoryChoices,
} from '../lib/onboarding-contract';
import {
  OnboardingDraftStore,
  ONBOARDING_DRAFT_SCHEMA_VERSION,
  ONBOARDING_DRAFT_TTL_MS,
  getDraftStorageKey,
  type StorageAdapter,
  type Clock,
  type OnboardingDraftData,
  type OnboardingDraftEnvelope,
} from '../lib/onboardingDraft';
import { suggestedLifeStage } from '../lib/profile-constants';

/**
 * Controllable in-memory storage adapter for testing asynchronous out-of-order execution,
 * latency injection, and edge-case cancellation without duplicating production logic.
 */
class ControllableStorageAdapter implements StorageAdapter {
  public map = new Map<string, string>();
  public setItemHooks: Array<{ key: string; value: string; delayMs?: number }> = [];

  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }

  async removeItem(key: string): Promise<void> {
    this.map.delete(key);
  }

  async getAllKeys(): Promise<readonly string[]> {
    return Array.from(this.map.keys());
  }

  async multiRemove(keys: readonly string[]): Promise<void> {
    for (const key of keys) {
      this.map.delete(key);
    }
  }
}

class ControllableClock implements Clock {
  public currentTime: number;

  constructor(initialTime: number = 1700000000000) {
    this.currentTime = initialTime;
  }

  now(): number {
    return this.currentTime;
  }

  advance(ms: number) {
    this.currentTime += ms;
  }
}

describe('Onboarding Data Contract & Draft Persistence Suite', () => {
  describe('1. Tradition-Aware Ready Destination Resolver', () => {
    it('resolves genuine first-practice route for Hindu tradition', () => {
      const cta = getOnboardingReadyPracticeCta('hindu');
      assert.notEqual(cta, null);
      assert.equal(cta?.route, '/bhakti/mala');
      assert.equal(cta?.labelEn, 'Begin Japa Mala');
      assert.equal(cta?.labelHi, 'जाप माला शुरू करें');
    });

    it('resolves genuine meditation route for Buddhist tradition', () => {
      const cta = getOnboardingReadyPracticeCta('buddhist');
      assert.notEqual(cta, null);
      assert.equal(cta?.route, '/bhakti/zen');
      assert.equal(cta?.labelEn, 'Begin Meditation');
      assert.equal(cta?.labelHi, 'ध्यान शुरू करें');
    });

    it('returns null for Sikh and Jain traditions when no verified first-practice destination exists', () => {
      const sikhCta = getOnboardingReadyPracticeCta('sikh');
      const jainCta = getOnboardingReadyPracticeCta('jain');

      assert.equal(sikhCta, null, 'Sikh has no appropriate dedicated first-practice screen yet');
      assert.equal(jainCta, null, 'Jain has no appropriate dedicated first-practice screen yet');
    });

    it('returns null for Universal / None tradition rather than prescribing a ritual', () => {
      const noneCta = getOnboardingReadyPracticeCta('none');
      assert.equal(noneCta, null, 'Universal seeker has no unsupported prescribed practice');
    });

    it('builds standard steps for Universal / None tradition without Hindu-specific steps', () => {
      const steps = buildSteps('none');
      assert.equal(steps.length, 7);
      assert.equal(steps.includes('nakshatra'), false);
      assert.equal(steps.includes('calendarProfile'), false);
      assert.equal(steps.includes('ready'), true);
    });
  });

  describe('2. Notification Decision Table & Intent Invariants', () => {
    it('keeps a deferred permission distinct from denial and uses Settings only after the OS blocks another prompt', () => {
      assert.equal(getPermissionRecoveryAction(false, true), 'request', 'deferred users can still make the initial choice');
      assert.equal(getPermissionRecoveryAction(true, true), 'retry', 'a retry is available while the OS can prompt again');
      assert.equal(getPermissionRecoveryAction(true, false), 'settings', 'a hard denial must recover through device settings');
    });

    const expectedAllEnabledPayload = {
      wants_festival_reminders: true,
      wants_vrat_reminders: true,
      wants_tithi_reminders: true,
      wants_nitya_reminders: true,
      nitya_reminder_enabled: true,
      wants_shloka_reminders: true,
      wants_evening_reminder: true,
      wants_madhyahn_reminder: true,
      wants_sattvic_reminders: true,
      wants_mood_reminders: true,
      wants_community_notifications: true,
      wants_family_notifications: true,
      quiz_reminder_enabled: true,
      quiz_reminder_time: '10:00',
      dharm_veer_reminder_enabled: true,
      japa_reminder_enabled: true,
      japa_reminder_time: '07:00',
      wants_brahma_muhurta_reminders: true,
      wants_sankalpa_midpoint_reminders: true,
      wants_family_remembrance_reminders: true,
      family_remembrance_time: '09:00',
      wants_family_occasion_reminders: true,
    };

    const expectedAllDisabledPayload = {
      ...expectedAllEnabledPayload,
      wants_festival_reminders: false,
      wants_vrat_reminders: false,
      wants_tithi_reminders: false,
      wants_nitya_reminders: false,
      nitya_reminder_enabled: false,
      wants_shloka_reminders: false,
      wants_evening_reminder: false,
      wants_madhyahn_reminder: false,
      wants_sattvic_reminders: false,
      wants_mood_reminders: false,
      wants_community_notifications: false,
      wants_family_notifications: false,
      quiz_reminder_enabled: false,
      dharm_veer_reminder_enabled: false,
      japa_reminder_enabled: false,
      wants_brahma_muhurta_reminders: false,
      wants_sankalpa_midpoint_reminders: false,
      wants_family_remembrance_reminders: false,
    };
    // Named only when chosen: its column is newer than the app's other ones and defaults to off.
    delete (expectedAllDisabledPayload as Record<string, unknown>).wants_family_occasion_reminders;

    const ALL_TRUE = Object.fromEntries(NOTIFICATION_CHOICE_KEYS.map((key) => [key, true])) as NotificationCategoryChoices;
    const ALL_FALSE = Object.fromEntries(NOTIFICATION_CHOICE_KEYS.map((key) => [key, false])) as NotificationCategoryChoices;

    it('OS push eligibility depends only on the OS choice and live permission, never on category preference', () => {
      assert.equal(computePushNotificationEligibility('enabled', true), true);
      assert.equal(computePushNotificationEligibility('enabled', false), false, 'Push token registration must be false when OS denied');
      assert.equal(computePushNotificationEligibility('disabled', true), false, 'Push token registration must be false when user deferred via Not now');
      assert.equal(computePushNotificationEligibility('disabled', false), false);
      assert.equal(computeFinalNotificationState('unset', true), false);
      assert.equal(computeFinalNotificationState('unset', false), false);
    });

    it('every category true maps to every flag true, independent of the OS push choice', () => {
      assert.deepEqual(getNotificationPersistencePayload(ALL_TRUE), expectedAllEnabledPayload);
    });

    it('every category false maps to every flag false', () => {
      assert.deepEqual(getNotificationPersistencePayload(ALL_FALSE), expectedAllDisabledPayload);
    });

    it('saves no reminders when the form is skipped or no choices are passed', () => {
      assert.equal(NOTIFICATION_CHOICE_KEYS.length, 18);
      assert.deepEqual(NO_NOTIFICATION_CATEGORY_CHOICES, ALL_FALSE);
      assert.deepEqual(getNotificationPersistencePayload(NO_NOTIFICATION_CATEGORY_CHOICES), expectedAllDisabledPayload);
      assert.deepEqual(getNotificationPersistencePayload(), expectedAllDisabledPayload);
      assert.equal(hasAnyNotificationChoice(NO_NOTIFICATION_CATEGORY_CHOICES), false);
      assert.equal(Object.isFrozen(NO_NOTIFICATION_CATEGORY_CHOICES), true);
    });

    // The profile column(s) each single notification writes, and nothing else.
    const COLUMN_BY_KEY: Record<NotificationChoiceKey, string> = {
      festival: 'wants_festival_reminders', vrat: 'wants_vrat_reminders', tithi: 'wants_tithi_reminders',
      sankalpaMidpoint: 'wants_sankalpa_midpoint_reminders', shloka: 'wants_shloka_reminders', nitya: 'wants_nitya_reminders',
      midday: 'wants_madhyahn_reminder', evening: 'wants_evening_reminder', sattvic: 'wants_sattvic_reminders',
      japa: 'japa_reminder_enabled', mood: 'wants_mood_reminders', quiz: 'quiz_reminder_enabled',
      dharmVeer: 'dharm_veer_reminder_enabled', community: 'wants_community_notifications', family: 'wants_family_notifications',
      familyRemembrance: 'wants_family_remembrance_reminders', familyOccasions: 'wants_family_occasion_reminders',
      brahmaMuhurta: 'wants_brahma_muhurta_reminders',
    };

    it('each notification writes only its own flag: no switch turns another one on', () => {
      const booleanColumns = Object.values(COLUMN_BY_KEY);
      assert.equal(new Set(booleanColumns).size, booleanColumns.length, 'one distinct column per notification');
      for (const key of NOTIFICATION_CHOICE_KEYS) {
        const payload = getNotificationPersistencePayload({ ...ALL_FALSE, [key]: true }) as Record<string, unknown>;
        for (const [other, column] of Object.entries(COLUMN_BY_KEY)) {
          // The family birthdays switch is left out when off (the column defaults to off).
          const value = other === 'familyOccasions' ? payload[column] ?? false : payload[column];
          assert.equal(value, other === key, `${key} on: ${column} should be ${other === key}`);
        }
      }
    });

    it('Dharm Veer and the quiz are separate choices now (they used to share one switch)', () => {
      const onlyQuiz = getNotificationPersistencePayload({ ...ALL_FALSE, quiz: true });
      assert.equal(onlyQuiz.quiz_reminder_enabled, true);
      assert.equal(onlyQuiz.dharm_veer_reminder_enabled, false);
      const onlyDharmVeer = getNotificationPersistencePayload({ ...ALL_FALSE, dharmVeer: true });
      assert.equal(onlyDharmVeer.dharm_veer_reminder_enabled, true);
      assert.equal(onlyDharmVeer.quiz_reminder_enabled, false);
    });

    it('only a real true switches anything on (no truthy value can opt in)', () => {
      for (const value of [1, 'true', 'yes', {}, [], null, undefined] as unknown[]) {
        const payload = getNotificationPersistencePayload({ ...ALL_FALSE, shloka: value as boolean });
        assert.equal(payload.wants_shloka_reminders, false, JSON.stringify(value));
      }
    });

    it('draft restore keeps only known switches with real booleans and ignores the old bundled keys', () => {
      assert.deepEqual(readNotificationChoices(undefined), ALL_FALSE);
      assert.deepEqual(readNotificationChoices(null), ALL_FALSE);
      assert.deepEqual(readNotificationChoices([true, true]), ALL_FALSE);
      assert.deepEqual(readNotificationChoices({ festivalsAndVrats: true, dailySadhana: true, dailyQuiz: true, communityAndFamily: true }), ALL_FALSE,
        'a draft from the bundled build must not switch anything on');
      assert.deepEqual(readNotificationChoices({ shloka: true, mood: 'true', quiz: 1, madeUp: true, vrat: false }), { ...ALL_FALSE, shloka: true });
      assert.equal(readNotificationChoices({ brahmaMuhurta: true }).brahmaMuhurta, true);
    });

    it('builds full profile payload reflecting final notification decision', () => {
      const profile = buildOnboardingProfilePayload({
        displayName: 'Prince',
        tradition: 'hindu',
        language: 'en',
        dateOfBirth: '1990-01-01',
        gender: 'male',
        lifeStage: 'grihastha',
        rashi: 'Karka',
        nakshatra: 'Pushya',
        gotra: 'Kashyap',
        calendarProfile: 'north_indian_purnimanta',
        calendarScope: 'all_observances',
        goals: ['peace'],
        notificationCategories: ALL_TRUE,
        religiousDataConsent: true,
        consentRecordedAt: '2026-10-15T08:00:00.000Z',
      });

      assert.equal(profile.wants_festival_reminders, true);
      assert.equal(profile.wants_vrat_reminders, true);
      assert.equal(profile.wants_tithi_reminders, true);
      assert.equal(profile.wants_nitya_reminders, true);
      assert.equal(profile.wants_shloka_reminders, true);
      assert.equal(profile.wants_evening_reminder, true);
      assert.equal(profile.wants_madhyahn_reminder, true);
      assert.equal(profile.wants_sattvic_reminders, true);
      assert.equal(profile.wants_mood_reminders, true);
      assert.equal(profile.wants_community_notifications, true);
      assert.equal(profile.wants_family_notifications, true);
      assert.equal(profile.quiz_reminder_enabled, true);
      assert.equal(profile.quiz_reminder_time, '10:00');
      assert.equal(profile.dharm_veer_reminder_enabled, true);
      assert.equal(profile.japa_reminder_enabled, true);
      assert.equal(profile.japa_reminder_time, '07:00');
      assert.equal(profile.wants_brahma_muhurta_reminders, true);
      assert.equal(profile.wants_sankalpa_midpoint_reminders, true);
      assert.equal(profile.wants_family_remembrance_reminders, true);
      assert.equal(profile.family_remembrance_time, '09:00');
      assert.equal(profile.wants_family_occasion_reminders, true);
      assert.equal(profile.onboarding_completed, true);
    });

    it('includes captured location fields only when location was actually granted', () => {
      const base = {
        displayName: 'Prince',
        tradition: 'hindu' as const,
        language: 'en' as const,
        dateOfBirth: '1990-01-01',
        gender: 'male' as const,
        lifeStage: 'grihastha' as const,
        rashi: 'Karka',
        nakshatra: 'Pushya',
        gotra: 'Kashyap',
        calendarProfile: 'north_indian_purnimanta' as const,
        calendarScope: 'all_observances' as const,
        goals: ['peace'],
        notificationCategories: DEFAULT_NOTIFICATION_CATEGORY_CHOICES,
        religiousDataConsent: true,
        consentRecordedAt: '2026-10-15T08:00:00.000Z',
      };

      const withLocation = buildOnboardingProfilePayload({
        ...base,
        location: { latitude: 41.3275, longitude: 19.8189, city: 'Tirana', country: 'Albania' },
      });
      assert.equal(withLocation.latitude, 41.3275);
      assert.equal(withLocation.longitude, 19.8189);
      assert.equal(withLocation.city, 'Tirana');
      assert.equal(withLocation.country, 'Albania');

      // Skipped/denied: the keys must be absent entirely, never written as
      // null -- an onboarding skip must never overwrite an existing value.
      const skipped = buildOnboardingProfilePayload({ ...base, location: null });
      assert.equal('latitude' in skipped, false);
      assert.equal('longitude' in skipped, false);
      assert.equal('city' in skipped, false);
      assert.equal('country' in skipped, false);

      const omitted = buildOnboardingProfilePayload(base);
      assert.equal('latitude' in omitted, false);
    });
  });

  describe('3. Production User-Scoped OnboardingDraftStore Invariants', () => {
    it('isolates storage keys strictly per user', () => {
      const keyUserA = getDraftStorageKey('user-aaa-111');
      const keyUserB = getDraftStorageKey('user-bbb-222');

      assert.notEqual(keyUserA, keyUserB);
      assert.equal(keyUserA, 'shoonaya_onboarding_draft_v1_user-aaa-111');
      assert.equal(keyUserB, 'shoonaya_onboarding_draft_v1_user-bbb-222');
    });

    it('ensures notification OS permission is absent from serialized drafts while user choice is preserved', async () => {
      const storage = new ControllableStorageAdapter();
      const clock = new ControllableClock();
      const store = new OnboardingDraftStore(storage, clock);

      const sampleDraft: OnboardingDraftData = {
        step: 'notifications',
        tradition: 'hindu',
        language: 'hi',
        dateOfBirth: '1992-04-12',
        gender: 'female',
        lifeStage: 'grihastha',
        rashi: 'Mesh',
        nakshatra: 'Ashwini',
        gotra: 'Kashyap',
        calendarProfile: 'north_indian_purnimanta',
        calendarScope: 'all_observances',
        goals: ['peace'],
        name: 'Pooja',
        notificationChoice: 'disabled',
        deniedNotificationPromptShown: true,
      };

      await store.saveDraft('user-1', sampleDraft);

      const rawSerialized = await storage.getItem(getDraftStorageKey('user-1'));
      assert.notEqual(rawSerialized, null);
      assert.equal(rawSerialized?.includes('notificationsPermissionGranted'), false, 'Dynamic OS permission must NOT be serialized');

      const restored = await store.readDraft('user-1');
      assert.notEqual(restored, null);
      assert.equal(restored?.notificationChoice, 'disabled', 'User notification choice must be preserved');
      assert.equal(restored?.name, 'Pooja');
    });

    it('newer same-user navigation wins despite delayed asynchronous writes', async () => {
      const storage = new ControllableStorageAdapter();
      const clock = new ControllableClock();
      const store = new OnboardingDraftStore(storage, clock);

      const baseDraft: OnboardingDraftData = {
        step: 'preferences',
        tradition: 'hindu',
        language: 'en',
        dateOfBirth: '',
        gender: 'prefer_not',
        lifeStage: null,
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: [],
        name: '',
      };

      const step1Draft: OnboardingDraftData = { ...baseDraft, step: 'preferences' };
      const step2Draft: OnboardingDraftData = { ...baseDraft, step: 'personal', dateOfBirth: '1990-01-01' };
      const step3Draft: OnboardingDraftData = { ...baseDraft, step: 'goals', goals: ['peace', 'focus'] };

      // Queue saves rapidly (simulating fast user navigation)
      const p1 = store.saveDraft('user-1', step1Draft);
      const p2 = store.saveDraft('user-1', step2Draft);
      const p3 = store.saveDraft('user-1', step3Draft);

      await Promise.all([p1, p2, p3]);

      const finalDraft = await store.readDraft('user-1');
      assert.equal(finalDraft?.step, 'goals', 'Latest queued step (step 3) must be the final saved state');
      assert.deepEqual(finalDraft?.goals, ['peace', 'focus']);
    });

    it('separate users remain isolated and do not delay or suppress each other', async () => {
      const storage = new ControllableStorageAdapter();
      const clock = new ControllableClock();
      const store = new OnboardingDraftStore(storage, clock);

      const userADraft: OnboardingDraftData = {
        step: 'personal',
        tradition: 'hindu',
        language: 'en',
        dateOfBirth: '1985-05-10',
        gender: 'male',
        lifeStage: 'grihastha',
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: [],
        name: 'User A',
      };

      const userBDraft: OnboardingDraftData = {
        step: 'name',
        tradition: 'buddhist',
        language: 'hi',
        dateOfBirth: '1995-11-20',
        gender: 'female',
        lifeStage: null,
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: ['mindfulness'],
        name: 'User B',
      };

      await Promise.all([
        store.saveDraft('user-A', userADraft),
        store.saveDraft('user-B', userBDraft),
      ]);

      const readA = await store.readDraft('user-A');
      const readB = await store.readDraft('user-B');

      assert.equal(readA?.name, 'User A');
      assert.equal(readA?.tradition, 'hindu');
      assert.equal(readB?.name, 'User B');
      assert.equal(readB?.tradition, 'buddhist');
    });

    it('pending save cannot recreate a draft after clearDraft', async () => {
      class LatencyStorageAdapter extends ControllableStorageAdapter {
        public readonly writeStarted: Promise<void>;
        private resolveWriteStarted: (() => void) | null = null;
        private readonly writeGate: Promise<void>;
        private resolveWriteGate: (() => void) | null = null;

        constructor() {
          super();
          this.writeStarted = new Promise<void>((resolve) => {
            this.resolveWriteStarted = resolve;
          });
          this.writeGate = new Promise<void>((resolve) => {
            this.resolveWriteGate = resolve;
          });
        }

        override async setItem(key: string, value: string): Promise<void> {
          this.resolveWriteStarted?.();
          await this.writeGate;
          await super.setItem(key, value);
        }

        releaseWrite() {
          this.resolveWriteGate?.();
        }
      }

      const delayedStorage = new LatencyStorageAdapter();
      const clock = new ControllableClock();
      const store = new OnboardingDraftStore(delayedStorage, clock);

      const draft: OnboardingDraftData = {
        step: 'personal',
        tradition: 'hindu',
        language: 'en',
        dateOfBirth: '1990-01-01',
        gender: 'male',
        lifeStage: null,
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: [],
        name: 'Prince',
      };

      // Start saving draft with artificial latency
      const savePromise = store.saveDraft('user-1', draft);
      await delayedStorage.writeStarted;

      // The write is now genuinely inside setItem. Clearing must queue behind
      // it and remove the value after the blocked write is released.
      const clearPromise = store.clearDraft('user-1');
      delayedStorage.releaseWrite();
      await Promise.all([savePromise, clearPromise]);

      const finalDraft = await store.readDraft('user-1');
      assert.equal(finalDraft, null, 'Earlier pending save must NOT recreate draft after clearDraft was called');

      const futureDraft: OnboardingDraftData = { ...draft, step: 'goals', goals: ['peace'] };
      await store.saveDraft('user-1', futureDraft);
      assert.equal((await store.readDraft('user-1'))?.step, 'goals', 'A future save must work after clearDraft');
    });

    it('clearAllDrafts invalidates all pending writes across all users', async () => {
      class MultiWriteLatencyStorageAdapter extends ControllableStorageAdapter {
        public readonly allWritesStarted: Promise<void>;
        private resolveAllWritesStarted: (() => void) | null = null;
        private readonly writeGate: Promise<void>;
        private resolveWriteGate: (() => void) | null = null;
        private startedWrites = 0;

        constructor(private readonly expectedWrites: number) {
          super();
          this.allWritesStarted = new Promise<void>((resolve) => {
            this.resolveAllWritesStarted = resolve;
          });
          this.writeGate = new Promise<void>((resolve) => {
            this.resolveWriteGate = resolve;
          });
        }

        override async setItem(key: string, value: string): Promise<void> {
          this.startedWrites += 1;
          if (this.startedWrites === this.expectedWrites) {
            this.resolveAllWritesStarted?.();
          }
          await this.writeGate;
          await super.setItem(key, value);
        }

        releaseWrites() {
          this.resolveWriteGate?.();
        }
      }

      const storage = new MultiWriteLatencyStorageAdapter(2);
      const clock = new ControllableClock();
      const store = new OnboardingDraftStore(storage, clock);

      const draft: OnboardingDraftData = {
        step: 'preferences',
        tradition: 'sikh',
        language: 'en',
        dateOfBirth: '',
        gender: 'prefer_not',
        lifeStage: null,
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: [],
        name: '',
      };

      const saveUser1 = store.saveDraft('user-1', draft);
      const saveUser2 = store.saveDraft('user-2', draft);
      await storage.allWritesStarted;

      const clearAllPromise = store.clearAllDrafts();
      storage.releaseWrites();
      await Promise.all([saveUser1, saveUser2, clearAllPromise]);

      assert.equal(await store.readDraft('user-1'), null);
      assert.equal(await store.readDraft('user-2'), null);
      assert.equal(storage.map.size, 0);

      const futureDraft: OnboardingDraftData = { ...draft, step: 'name', name: 'New session' };
      await store.saveDraft('user-1', futureDraft);
      assert.equal((await store.readDraft('user-1'))?.name, 'New session', 'A future save must work after clearAllDrafts');
    });

    it('rejects expired drafts (> 7 days TTL) and removes them from storage', async () => {
      const storage = new ControllableStorageAdapter();
      const clock = new ControllableClock(1700000000000);
      const store = new OnboardingDraftStore(storage, clock);

      const draft: OnboardingDraftData = {
        step: 'personal',
        tradition: 'hindu',
        language: 'en',
        dateOfBirth: '1990-01-01',
        gender: 'male',
        lifeStage: null,
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: [],
        name: 'Prince',
      };

      await store.saveDraft('user-1', draft);
      assert.notEqual(await store.readDraft('user-1'), null);

      // Advance clock by 7 days + 1 minute
      clock.advance(ONBOARDING_DRAFT_TTL_MS + 60000);

      const expiredRead = await store.readDraft('user-1');
      assert.equal(expiredRead, null, 'Expired draft must return null');
      assert.equal(await storage.getItem(getDraftStorageKey('user-1')), null, 'Expired draft must be purged from storage');
    });

    it('rejects malformed envelopes, wrong user IDs, wrong schema versions, and future timestamps safely', async () => {
      const storage = new ControllableStorageAdapter();
      const clock = new ControllableClock(1700000000000);
      const store = new OnboardingDraftStore(storage, clock);

      const key = getDraftStorageKey('user-victim');

      // 1. Malformed JSON
      await storage.setItem(key, '{ invalid json');
      assert.equal(await store.readDraft('user-victim'), null);
      assert.equal(await storage.getItem(key), null);

      // 2. Wrong schema version
      const wrongSchemaEnvelope: OnboardingDraftEnvelope = {
        schemaVersion: 999,
        userId: 'user-victim',
        savedAt: clock.now(),
        data: { step: 'personal' } as any,
      };
      await storage.setItem(key, JSON.stringify(wrongSchemaEnvelope));
      assert.equal(await store.readDraft('user-victim'), null);

      // 3. Wrong user ID
      const wrongUserEnvelope: OnboardingDraftEnvelope = {
        schemaVersion: ONBOARDING_DRAFT_SCHEMA_VERSION,
        userId: 'attacker-id',
        savedAt: clock.now(),
        data: { step: 'personal' } as any,
      };
      await storage.setItem(key, JSON.stringify(wrongUserEnvelope));
      assert.equal(await store.readDraft('user-victim'), null);

      // 4. Invalid future timestamp (> 60s ahead)
      const futureEnvelope: OnboardingDraftEnvelope = {
        schemaVersion: ONBOARDING_DRAFT_SCHEMA_VERSION,
        userId: 'user-victim',
        savedAt: clock.now() + 10000000,
        data: { step: 'personal' } as any,
      };
      await storage.setItem(key, JSON.stringify(futureEnvelope));
      assert.equal(await store.readDraft('user-victim'), null);
    });
  });

  describe('4. Life Stage & Step Counting Invariants', () => {
    it('persists life_stage as null when unanswered, never defaulting to brahmacharya', () => {
      const unansweredProfile = buildOnboardingProfilePayload({
        displayName: 'Seeker',
        tradition: 'hindu',
        language: 'en',
        dateOfBirth: '',
        gender: 'prefer_not',
        lifeStage: null,
        rashi: '',
        nakshatra: '',
        gotra: '',
        calendarProfile: '',
        calendarScope: '',
        goals: [],
        notificationCategories: DEFAULT_NOTIFICATION_CATEGORY_CHOICES,
        religiousDataConsent: true,
        consentRecordedAt: '2026-10-15T08:00:00.000Z',
      });

      assert.equal(unansweredProfile.life_stage, null);
    });

    it('derives life stage from DOB correctly', () => {
      assert.equal(suggestedLifeStage('2010-01-01'), 'brahmacharya');
      assert.equal(suggestedLifeStage('1985-01-01'), 'grihastha');
      assert.equal(suggestedLifeStage('1960-01-01'), 'vanaprastha');
      assert.equal(suggestedLifeStage('1940-01-01'), 'sannyasa');
    });

    it('calculates active step count accurately (9 for Hindu, 6 for non-Hindu)', () => {
      const hinduSteps = buildSteps('hindu');
      const nonHinduSteps = buildSteps('sikh');

      assert.equal(getActiveSteps(hinduSteps).length, 9);
      assert.equal(getActiveSteps(nonHinduSteps).length, 6);

      assert.equal(stepEyebrow('preferences', hinduSteps, 'en'), 'Step 1 of 9');
      assert.equal(stepEyebrow('notifications', hinduSteps, 'en'), 'Step 8 of 9');
      assert.equal(stepEyebrow('location', hinduSteps, 'en'), 'Step 9 of 9');
      assert.equal(stepEyebrow('notifications', nonHinduSteps, 'en'), 'Step 5 of 6');
      assert.equal(stepEyebrow('location', nonHinduSteps, 'en'), 'Step 6 of 6');
    });
  });
});

describe('4. Marketing email consent from onboarding', () => {
  // The neutral tradition keeps the religious-data choice out of these tests, which are about the email choice alone.
  const base = {
    displayName: 'Prince',
    tradition: 'none' as const,
    language: 'en' as const,
    dateOfBirth: '1990-01-01',
    gender: 'male' as const,
    lifeStage: 'grihastha' as const,
    rashi: 'Karka',
    nakshatra: 'Pushya',
    gotra: 'Kashyap',
    calendarProfile: 'north_indian_purnimanta' as const,
    calendarScope: 'all_observances' as const,
    goals: ['peace'],
    notificationCategories: DEFAULT_NOTIFICATION_CATEGORY_CHOICES,
    religiousDataConsent: false,
    consentRecordedAt: '2026-10-15T08:00:00.000Z',
  };
  const ALL_CATEGORIES_FALSE: NotificationCategoryChoices = NO_NOTIFICATION_CATEGORY_CHOICES;
  const MARKETING_KEYS = ['marketing_consent', 'email_newsletter', 'consent_updated_at'];

  it('opting in sets both columns the campaign audience reads, and stamps the consent time', () => {
    const at = new Date('2026-10-15T08:30:00.000Z');
    assert.deepEqual(getMarketingConsentPayload(true, at), {
      marketing_consent: true,
      email_newsletter: true,
      consent_updated_at: '2026-10-15T08:30:00.000Z',
    });
  });

  it('not opting in writes nothing at all: a skip must never overwrite an existing choice', () => {
    assert.deepEqual(getMarketingConsentPayload(false), {});
  });

  it('only a real true counts: no truthy value can grant consent', () => {
    for (const value of [undefined, null, 0, 1, '', 'true', 'yes', {}, []] as unknown[]) {
      assert.deepEqual(getMarketingConsentPayload(value as boolean), {}, `value ${JSON.stringify(value)}`);
    }
  });

  it('the profile payload never writes email consent; the separate API owns it', () => {
    for (const payload of [
      buildOnboardingProfilePayload(base),
      buildOnboardingProfilePayload({ ...base, ...{ marketingOptIn: false } }),
    ]) {
      for (const key of MARKETING_KEYS) assert.equal(key in payload, false, `${key} must be absent`);
    }
  });

  it('turning reminders on does not turn marketing email on (they are separate choices)', () => {
    const payload = buildOnboardingProfilePayload({ ...base, notificationCategories: { ...DEFAULT_NOTIFICATION_CATEGORY_CHOICES, festival: true, shloka: true } });
    assert.equal(payload.wants_festival_reminders, true);
    assert.equal('marketing_consent' in payload, false);
  });

  it('turning marketing on does not turn reminders on', () => {
    const payload = buildOnboardingProfilePayload({ ...base, notificationCategories: ALL_CATEGORIES_FALSE, ...{ marketingOptIn: true } });
    assert.equal(payload.wants_festival_reminders, false);
    assert.equal('marketing_consent' in payload, false);
    assert.equal('email_newsletter' in payload, false);
  });

  it('the email choice itself does not touch the other consent columns (religious data, activity, analytics)', () => {
    const payload = getMarketingConsentPayload(true) as Record<string, unknown>;
    for (const key of ['consent_religious_data', 'consent_activity_personalization', 'consent_product_analytics', 'whatsapp_opt_in']) {
      assert.equal(key in payload, false, `${key} must not be written by this choice`);
    }
  });

  it('the email choice and the religious-data choice are independent in all four combinations', () => {
    for (const email of [false, true]) {
      for (const religious of [false, true]) {
        const p = buildOnboardingProfilePayload({
          ...base,
          tradition: 'hindu',
          religiousDataConsent: religious,
          ...{ marketingOptIn: email },
        }) as Record<string, unknown>;
        assert.equal(p.consent_religious_data, religious, `religious=${religious} email=${email}`);
        assert.equal('marketing_consent' in p, false, `religious=${religious} email=${email}`);
        assert.equal('email_newsletter' in p, false, `religious=${religious} email=${email}`);
        assert.equal(p.tradition, religious ? 'hindu' : 'none', `religious=${religious} email=${email}`);
      }
    }
  });
});
