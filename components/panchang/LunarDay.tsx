import { useMemo } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import type { PanchangData } from '@sangam/panchang-engine';
import { COLORS, FONTS, OVERLAYS, themeColor } from '@/lib/constants';
import { lunarMonthLabel } from '@/lib/lunarMonthLabel';

type Props = {
  day: PanchangData;
  /** The instant `day` was calculated for, so the month and the fortnight describe the same moment. */
  date: Date;
  tradition: string;
  isDark?: boolean;
};

/**
 * The lunar day, month, weekday, year and sun times -- the text content of
 * the Panchang hero's focal card. Rendered on a transparent background
 * inside components/panchang/PanchangHero.tsx, which supplies the sky and
 * moon artwork (split out 2026-12-28, together with the moon medallion this
 * used to draw itself).
 */
export function LunarDay({ day, date, tradition, isDark = true }: Props) {
  const waxing = day.paksha === 'Shukla';
  const theme = themeColor(isDark);
  // Sikh months are Nanakshahi, which this does not work out, so a Sikh profile is shown no month.
  const month = useMemo(() => (tradition === 'sikh' ? null : lunarMonthLabel(date)), [date, tradition]);
  return (
    <View style={styles.hero}>
      <Text style={[styles.date, { color: isDark ? COLORS.creamBg : theme.earth }]}>
        {date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      </Text>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{day.tithi}</Text>
      <Text style={[styles.date, { color: theme.brandStrong }]}>{month ? `${day.paksha} Paksha · ${month}` : `${day.paksha} Paksha`}</Text>
      <Text style={[styles.copy, { color: theme.dim }]}>
        Lunar day {waxing ? day.tithiIndex : day.tithiIndex - 15} of the {waxing ? 'waxing' : 'waning'} Moon
      </Text>
      <Text style={[styles.copy, { color: theme.dim }]}>{`${day.vara} · Vikram Samvat ${day.samvatYear}`}</Text>
      <View style={[styles.times, { borderColor: isDark ? OVERLAYS.white[0.12] : theme.border }]}>
        {(['sunrise', 'sunset'] as const).map(event => (
          <View key={event} style={styles.column}>
            <Feather name={event} size={19} color={theme.brand} />
            <Text style={[styles.copy, { color: theme.dim }]}>{event === 'sunrise' ? 'Sunrise' : 'Sunset'}</Text>
            <Text style={[styles.time, { color: theme.text }]}>{day[event]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 4 },
  date: { fontFamily: FONTS.sansSemiBold, fontSize: 15, lineHeight: 22, color: COLORS.creamBg, textAlign: 'center' },
  title: { fontFamily: FONTS.serifBold, fontSize: 36, lineHeight: 44, textAlign: 'center', color: COLORS.creamBg },
  copy: { color: COLORS.creamBg, fontFamily: FONTS.sans, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  times: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, paddingTop: 12,
    borderTopWidth: 1, borderColor: OVERLAYS.white[0.12], gap: 8 },
  column: { flexGrow: 1, flexBasis: 120, alignItems: 'center' },
  time: { color: COLORS.creamBg, fontFamily: FONTS.sansSemiBold, fontSize: 18, lineHeight: 26, textAlign: 'center' },
});
