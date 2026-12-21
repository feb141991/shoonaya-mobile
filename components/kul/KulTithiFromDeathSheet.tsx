/**
 * "Don't know the tithi? Work it out": the date, time and place of a death give the tithi that was running then, for the
 * family to confirm. Nothing typed here is saved: it lives in the sheet's content, which closing the sheet or changing
 * the account discards, and only the tithi the family picks reaches the form.
 */
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton, Choice, Field } from '@/components/kul/KulFormParts';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { searchCities, searchLocalCitySuggestions, type CitySuggestion } from '@/lib/citySearch';
import { COLORS, MIN_TOUCH_TARGET, RADII, SPACING, TYPE, type themeColor } from '@/lib/constants';
import { describeTimeFailure, parseTimeOfDay } from '@/lib/date-input';
import { fetchDeathTithi, type KulDeathTithiCandidate, type KulMonthSystem } from '@/lib/kul';
import { localIsoDate, MASA_NAMES, TITHI_NAMES } from '@/lib/kulScreenData';
import { describeFailure } from '@/lib/user-facing-error';

const TIME_CHOICES = [
  { value: 'unknown', label: "I don't know" },
  { value: 'early', label: 'Early hours · 12 am to 6 am' },
  { value: 'morning', label: 'Morning · 6 am to 12' },
  { value: 'afternoon', label: 'Afternoon · 12 to 6 pm' },
  { value: 'night', label: 'Night · 6 pm to 12' },
  { value: 'exact', label: 'Exact time' },
] as const;

type TimeChoice = (typeof TIME_CHOICES)[number]['value'];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-08-05 13:13" as "5 Aug 2025, 13:13". */
function formatStamp(stamp: string): string {
  const [date, time] = stamp.split(' ');
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${SHORT_MONTHS[month - 1]} ${year}, ${time}`;
}

function names(found: KulDeathTithiCandidate) {
  const month = `${found.masaIsAdhika ? 'Adhika ' : ''}${MASA_NAMES[found.masa - 1]}`;
  const fortnight = found.paksha === 'shukla' ? 'Shukla (bright) fortnight' : 'Krishna (dark) fortnight';
  const tithi = found.tithi === 15 ? (found.paksha === 'shukla' ? 'Purnima' : 'Amavasya') : TITHI_NAMES[found.tithi - 1];
  return { full: `${month}, ${fortnight}, ${tithi}`, short: `${month} ${tithi}` };
}

export type KulTithiFromDeathSheetProps = {
  visible: boolean;
  userId: string;
  monthSystem: KulMonthSystem;
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  onClose: () => void;
  onChoose: (found: KulDeathTithiCandidate) => void;
};

export function KulTithiFromDeathSheet(props: KulTithiFromDeathSheetProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <SheetContent {...props} />
    </Modal>
  );
}

function SheetContent({ userId, monthSystem, isDark, theme, onClose, onChoose }: KulTithiFromDeathSheetProps) {
  const insets = useSafeAreaInsets();
  const [date, setDate] = useState('');
  const [timeChoice, setTimeChoice] = useState<TimeChoice>('unknown');
  const [timeText, setTimeText] = useState('');
  const [placeText, setPlaceText] = useState('');
  const [place, setPlace] = useState<CitySuggestion | null>(null);
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [candidates, setCandidates] = useState<KulDeathTithiCandidate[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // An answer or a place list is shown only if nothing was changed since it was asked for.
  const askRef = useRef(0);
  const searchRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    searchRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const changed = () => {
    askRef.current += 1;
    setCandidates(null);
    setError('');
    setBusy(false);
  };

  const stopSearch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    return ++searchRef.current;
  };

  const typePlace = (text: string) => {
    changed();
    setPlaceText(text);
    setPlace(null);
    const revision = stopSearch();
    if (text.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    setSuggestions(searchLocalCitySuggestions(text, 5));
    timerRef.current = setTimeout(() => {
      void searchCities(text, 5)
        .then((found) => { if (searchRef.current === revision) setSuggestions(found); })
        .catch(() => {});
    }, 400);
  };

  const pickPlace = (item: CitySuggestion) => {
    changed();
    stopSearch();
    setPlace(item);
    setPlaceText(item.label);
    setSuggestions([]);
  };

  const workItOut = async () => {
    if (!date) return setError('Choose the date of death.');
    let time: string = timeChoice;
    if (timeChoice === 'exact') {
      const parsed = parseTimeOfDay(timeText);
      if (!parsed.ok) return setError(describeTimeFailure(parsed.reason));
      time = parsed.value;
    }
    if (!place) return setError('Choose the town or city from the list, so its time zone is known.');

    const asked = ++askRef.current;
    setError('');
    setCandidates(null);
    setBusy(true);
    try {
      const answer = await fetchDeathTithi(userId, { date, time, timeZone: place.timezone, monthSystem });
      if (askRef.current !== asked) return;
      setCandidates(answer.candidates);
    } catch (failure) {
      if (askRef.current !== asked) return;
      setError(describeFailure(failure, 'Could not work out the tithi. Please try again.', 'en', {
        404: 'Working out the tithi is not available yet. Enter the tithi your family follows.',
      }));
    }
    setBusy(false);
  };

  const single = candidates?.length === 1;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: Math.max(insets.bottom, SPACING.lg) + SPACING.sm }]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.headerRow}>
            <Text accessibilityRole="header" style={[TYPE.cardHeading, styles.fill, { color: theme.text }]}>Find the tithi</Text>
            <PressableSurface
              onPress={onClose}
              accessibilityLabel="Close find the tithi"
              style={[styles.closeButton, { backgroundColor: theme.cardSoft, borderColor: theme.borderSoft }]}
            >
              <Feather name="x" size={18} color={theme.text} />
            </PressableSurface>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            <Text style={[TYPE.caption, { color: theme.dim }]}>
              Give the date, time and place of death, and Kutumb works out the tithi that was running then. The place is used only for its time zone.
            </Text>

            <Text style={[TYPE.label, { color: theme.text }]}>Date of death</Text>
            <DatePickerField
              value={date}
              onChangeDate={(next) => { changed(); setDate(next); }}
              placeholder="Select date of death"
              modalTitle="Date of death"
              minDate="1800-01-01"
              maxDate={localIsoDate()}
            />

            <Text style={[TYPE.label, { color: theme.text }]}>Time</Text>
            <View style={styles.choices}>
              {TIME_CHOICES.map((choice) => (
                <Choice key={choice.value} label={choice.label} selected={timeChoice === choice.value} onPress={() => { changed(); setTimeChoice(choice.value); }} theme={theme} />
              ))}
            </View>
            {timeChoice === 'exact' ? (
              <Field
                accessibilityLabel="Time of death"
                value={timeText}
                onChangeText={(next) => { changed(); setTimeText(next); }}
                placeholder="24-hour time, such as 14:30"
                keyboardType="numbers-and-punctuation"
                theme={theme}
                maxLength={5}
              />
            ) : null}

            <Text style={[TYPE.label, { color: theme.text }]}>Place of death</Text>
            <Field
              accessibilityLabel="Town or city of death"
              value={placeText}
              onChangeText={typePlace}
              placeholder="Town or city"
              autoCorrect={false}
              theme={theme}
              maxLength={80}
            />
            {suggestions.map((item) => (
              <PressableSurface
                key={`${item.label}-${item.lat}-${item.lng}`}
                onPress={() => pickPlace(item)}
                accessibilityLabel={`Choose ${item.label}`}
                style={[styles.suggestion, { borderColor: theme.borderSoft, backgroundColor: theme.cardSoft }]}
              >
                <Feather name="map-pin" size={14} color={theme.brand} />
                <Text style={[TYPE.caption, styles.fill, { color: theme.text }]}>{item.label}</Text>
              </PressableSurface>
            ))}
            {place ? <Text style={[TYPE.caption, { color: theme.dim }]}>{`Time zone: ${place.timezone}`}</Text> : null}

            {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[TYPE.caption, { color: COLORS.danger }]}>{error}</Text> : null}
            <ActionButton label={busy ? 'Working it out…' : 'Work it out'} onPress={() => void workItOut()} disabled={busy} theme={theme} isDark={isDark} />

            {candidates ? (
              <View style={styles.answers} accessibilityLiveRegion="polite">
                <Text style={[TYPE.body, { color: theme.text }]}>
                  {single
                    ? `We worked out ${names(candidates[0]).full}. Is that what your family follows?`
                    : 'More than one tithi was running then. Which one does your family follow?'}
                </Text>
                {candidates.map((found) => (
                  <View key={`${found.paksha}-${found.tithi}-${found.startsAt}`} style={[styles.answer, { borderColor: theme.border, backgroundColor: theme.cardSoft }]}>
                    {single ? null : <Text style={[TYPE.label, { color: theme.text }]}>{names(found).full}</Text>}
                    <Text style={[TYPE.caption, { color: theme.dim }]}>
                      {`It ran from ${formatStamp(found.startsAt)} to ${formatStamp(found.endsAt)}, local time there.`}
                    </Text>
                    {!single && found.atRecordedTime ? <Text style={[TYPE.caption, { color: theme.brand }]}>Running at the time you gave</Text> : null}
                    {found.masaIsAdhika ? (
                      <Text style={[TYPE.caption, { color: theme.dim }]}>
                        An added (Adhika) month: the yearly date is kept in the regular month, and in the added month in a year that has it again.
                      </Text>
                    ) : null}
                    <ActionButton
                      label={single ? 'Yes, use this tithi' : `Use ${names(found).short}`}
                      onPress={() => onChoose(found)}
                      theme={theme}
                      isDark={isDark}
                      secondary
                    />
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={[TYPE.caption, { color: theme.dim }]}>
              This is a suggestion to confirm. A tithi your family or priest already follows wins over it. Kutumb does not save the date, time or place you enter here.
            </Text>
          </ScrollView>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: { flex: 1, backgroundColor: COLORS.bottomSheetScrim, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, borderTopWidth: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md },
  closeButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  body: { gap: SPACING.sm, paddingHorizontal: SPACING.xl, paddingBottom: SPACING.md },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  suggestion: { minHeight: MIN_TOUCH_TARGET, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, borderWidth: 1, borderRadius: RADII.md, paddingHorizontal: SPACING.md },
  answers: { gap: SPACING.sm },
  answer: { gap: 6, borderWidth: 1, borderRadius: RADII.md, padding: SPACING.md },
});
