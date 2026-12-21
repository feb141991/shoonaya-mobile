/**
 * A family's Pitru Paksha day under one remembrance date, and the sheet where a guardian changes it. The server works
 * the day out from the saved tithi (Dharmasindhu) and says why; families differ, so the screen says to confirm it and
 * the cases that depend on how or when a person died are a note, never a question about them.
 */
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton, Choice } from '@/components/kul/KulFormParts';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { COLORS, MIN_TOUCH_TARGET, RADII, SPACING, TYPE, type themeColor } from '@/lib/constants';
import type { KulEvent, KulPitruPakshaDay } from '@/lib/kul';
import { formatDate, TITHI_NAMES } from '@/lib/kulScreenData';

const REASON_NOTES: Record<string, (day: KulPitruPakshaDay) => string> = {
  same_tithi: () => 'The same tithi as the death.',
  amavasya: () => 'The death tithi was Amavasya.',
  purnima: () => 'For a death on Purnima the book allows Amavasya or Dwadashi. The app shows Amavasya.',
  chaturdashi: () => 'Chaturdashi is kept for deaths by weapon and the like. The book allows Amavasya or Dwadashi; the app shows Amavasya.',
  annual_in_fortnight: () => 'The yearly shraddha falls on the death tithi in this fortnight, so the book puts the Mahalaya on another tithi. The app shows Amavasya.',
  family_choice: (day) => `Chosen by your family. The book gives ${day.book_label}.`,
};

const BOOK_CASES = [
  'A sannyasi: Dwadashi.',
  'A married woman who died before her husband: Navami instead, while he is living.',
  'Bhadrapada Purnima: for ancestors above the great-grandfather, not for a death on Purnima.',
  'A death by weapon, poison, fire or water: also a rite on Chaturdashi, whatever the tithi of death.',
  'Any other death on Chaturdashi: Dwadashi or Amavasya.',
  'In the first year after a parent’s death: optional.',
];

// 0 is Purnima, 1 to 14 the dark fortnight, 15 Amavasya: the values the server stores.
const DAY_CHOICES = [
  { day: 0, label: 'Purnima' },
  ...TITHI_NAMES.slice(0, 14).map((label, index) => ({ day: index + 1, label })),
  { day: 15, label: 'Sarva Pitru Amavasya' },
];

type Theme = ReturnType<typeof themeColor>;

export type KulPitruDayProps = {
  event: KulEvent;
  canChange: boolean;
  theme: Theme;
  isDark: boolean;
  /** Resolves true once saved. */
  onSave: (event: KulEvent, day: number | null) => Promise<boolean>;
};

export function KulPitruDay({ event, canChange, theme, isDark, onSave }: KulPitruDayProps) {
  const [open, setOpen] = useState(false);
  const pitru = event.pitru_paksha;
  if (!pitru) return null;
  const reason = REASON_NOTES[pitru.reason]?.(pitru);
  return (
    <View style={styles.block}>
      <Text style={[TYPE.caption, { color: theme.text }]}>{`Pitru Paksha: ${formatDate(pitru.date)} · ${pitru.label}`}</Text>
      {reason ? <Text style={[TYPE.caption, { color: theme.dim }]}>{reason}</Text> : null}
      {pitru.provisional ? (
        <Text style={[TYPE.caption, { color: theme.dim }]}>Two afternoons hold this tithi alike this year. The book takes the earlier; families differ.</Text>
      ) : null}
      <Text style={[TYPE.caption, { color: theme.dim }]}>Confirm with your tradition.</Text>
      {canChange ? (
        <PressableSurface
          onPress={() => setOpen(true)}
          accessibilityLabel={`Change Pitru Paksha day for ${event.title}`}
          style={styles.change}
        >
          <Text style={[TYPE.caption, { color: theme.brand }]}>Change day</Text>
        </PressableSurface>
      ) : null}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <DaySheet
          title={event.title}
          pitru={pitru}
          theme={theme}
          isDark={isDark}
          onClose={() => setOpen(false)}
          onSave={async (day) => {
            const saved = await onSave(event, day);
            if (saved) setOpen(false);
            return saved;
          }}
        />
      </Modal>
    </View>
  );
}

function DaySheet({ title, pitru, theme, isDark, onClose, onSave }: {
  title: string;
  pitru: KulPitruPakshaDay;
  theme: Theme;
  isDark: boolean;
  onClose: () => void;
  onSave: (day: number | null) => Promise<boolean>;
}) {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<number | null>(pitru.chosen_day);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    if (!(await onSave(picked))) setBusy(false);
  };
  return (
    <Pressable style={styles.overlay} onPress={onClose}>
      <Pressable
        style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: Math.max(insets.bottom, SPACING.lg) + SPACING.sm }]}
        onPress={(pressed) => pressed.stopPropagation()}
      >
        <View style={styles.headerRow}>
          <Text accessibilityRole="header" style={[TYPE.cardHeading, styles.fill, { color: theme.text }]}>Pitru Paksha day</Text>
          <PressableSurface
            onPress={onClose}
            accessibilityLabel="Close Pitru Paksha day"
            style={[styles.close, { backgroundColor: theme.cardSoft, borderColor: theme.borderSoft }]}
          >
            <Feather name="x" size={18} color={theme.text} />
          </PressableSurface>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
          <Text style={[TYPE.caption, { color: theme.dim }]}>
            {`For ${title}. Choose another day if your family keeps one. Family remembrance reminders, if on, follow the day you save.`}
          </Text>
          <Choice
            label={`As the book gives: ${pitru.book_label}`}
            selected={picked === null}
            onPress={() => setPicked(null)}
            theme={theme}
          />
          <View style={styles.choices}>
            {DAY_CHOICES.map((choice) => (
              <Choice
                key={choice.day}
                label={choice.label}
                accessibilityLabel={`Keep it on ${choice.label}`}
                selected={picked === choice.day}
                onPress={() => setPicked(choice.day)}
                theme={theme}
              />
            ))}
          </View>
          <Text style={[TYPE.label, { color: theme.text }]}>What the book says about some deaths</Text>
          {BOOK_CASES.map((line) => <Text key={line} style={[TYPE.caption, { color: theme.dim }]}>{line}</Text>)}
          <Text style={[TYPE.caption, { color: theme.dim }]}>
            From the Dharmasindhu. Families and regions differ: confirm with your tradition.
          </Text>
          <ActionButton label={busy ? 'Saving…' : 'Save day'} onPress={() => void save()} disabled={busy} theme={theme} isDark={isDark} />
        </ScrollView>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  block: { gap: 2, marginTop: SPACING.sm },
  change: { minHeight: MIN_TOUCH_TARGET, alignSelf: 'flex-start', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: COLORS.bottomSheetScrim, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, borderTopWidth: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md },
  close: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  body: { gap: SPACING.sm, paddingHorizontal: SPACING.xl, paddingBottom: SPACING.md },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
});
