import { ReminderTimePicker } from '@/components/settings/ReminderTimePicker';
import type { themeColor } from '@/lib/constants';
import type { SettingsFields } from '@/lib/settingsCache';

type TimeField = 'japa_reminder_time' | 'quiz_reminder_time' | 'family_remembrance_time' | 'family_occasion_time';

// The reminders whose time a person can choose, and the hours the server accepts for each.
const TIMED_REMINDERS: Partial<Record<keyof SettingsFields, { field: TimeField; label: string; hint: string; fallback: string; min?: string; max?: string }>> = {
  japa_reminder_enabled: {
    field: 'japa_reminder_time', label: 'Japa reminder time', fallback: '07:00',
    hint: 'Uses your profile timezone. Choose when you would like a daily nudge to practise.',
  },
  quiz_reminder_enabled: {
    field: 'quiz_reminder_time', label: 'Quiz-ready reminder time', fallback: '10:00', min: '07:00', max: '15:00',
    hint: 'Uses your profile timezone. Choose 7:00 AM–3:00 PM; quiet hours and the daily notification limit still apply.',
  },
  wants_family_remembrance_reminders: {
    field: 'family_remembrance_time', label: 'Family remembrance reminder time', fallback: '09:00', min: '08:00', max: '21:59',
    hint: 'Uses your profile timezone. Choose 8:00 AM–9:59 PM. Quiet hours can move it to the next allowed time.',
  },
  wants_family_occasion_reminders: {
    field: 'family_occasion_time', label: 'Birthday & anniversary reminder time', fallback: '09:00', min: '08:00', max: '21:59',
    hint: 'Uses your profile timezone. Choose 8:00 AM–9:59 PM. Quiet hours can move it later the same day.',
  },
};

/** The time picker under a reminder switch, for reminders that have one and are on. */
export function ToggleReminderTime({
  toggleKey,
  settings,
  onSave,
  theme,
}: {
  toggleKey: keyof SettingsFields;
  settings: SettingsFields;
  onSave: (next: Partial<SettingsFields>) => void;
  theme: ReturnType<typeof themeColor>;
}) {
  const timed = TIMED_REMINDERS[toggleKey];
  if (!timed || settings[toggleKey] !== true) return null;
  return (
    <ReminderTimePicker
      label={timed.label}
      hint={timed.hint}
      value={settings[timed.field] ?? timed.fallback}
      fallback={timed.fallback}
      min={timed.min}
      max={timed.max}
      onSave={(clock) => onSave({ [timed.field]: clock })}
      theme={theme}
    />
  );
}
