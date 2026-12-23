import { useMemo } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import type { PanchangData } from '@sangam/panchang-engine';
import { COLORS, FONTS, OVERLAYS } from '@/lib/constants';
import { lunarMonthLabel } from '@/lib/lunarMonthLabel';

// Decorative medallion, not a computed moon position or illumination.
function Moon() {
  return (
    <Svg width={200} height={92} viewBox="0 0 200 92" accessible={false}>
      <Defs>
        <RadialGradient id="pearl" cx="72%" cy="25%" r="80%">
          <Stop offset="0" stopColor={COLORS.onMediaWhite} />
          <Stop offset=".45" stopColor={COLORS.creamBg} />
          <Stop offset="1" stopColor={COLORS.navy} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={100} cy={46} rx={94} ry={20} rotation={-12} origin="100,46"
        stroke={COLORS.brandGoldDark} strokeWidth={1} fill="none" />
      <Circle cx={100} cy={46} r={38} fill="url(#pearl)" />
      <Circle cx={176} cy={18} r={4} fill={COLORS.creamBg} />
    </Svg>
  );
}

type Props = {
  day: PanchangData;
  /** The instant `day` was calculated for, so the month and the fortnight describe the same moment. */
  date: Date;
  tradition: string;
};

/** The lunar day, month, weekday, year and sun times at the top of the Panchang screen. */
export function LunarDay({ day, date, tradition }: Props) {
  const waxing = day.paksha === 'Shukla';
  // Sikh months are Nanakshahi, which this does not work out, so a Sikh profile is shown no month.
  const month = useMemo(() => (tradition === 'sikh' ? null : lunarMonthLabel(date)), [date, tradition]);
  return (
    <LinearGradient colors={[COLORS.darkBg, COLORS.navy, COLORS.heroBgDark]} style={styles.hero}>
      <Text style={styles.date}>{date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Text>
      <Moon />
      <Text accessibilityRole="header" style={styles.title}>{day.tithi}</Text>
      <Text style={styles.date}>{month ? `${day.paksha} Paksha · ${month}` : `${day.paksha} Paksha`}</Text>
      <Text style={styles.copy}>
        Lunar day {waxing ? day.tithiIndex : day.tithiIndex - 15} of the {waxing ? 'waxing' : 'waning'} Moon
      </Text>
      <Text style={styles.copy}>{`${day.vara} · Vikram Samvat ${day.samvatYear}`}</Text>
      <View style={styles.times}>
        {(['sunrise', 'sunset'] as const).map(event => (
          <View key={event} style={styles.column}>
            <Feather name={event} size={20} color={COLORS.brandGoldDark} />
            <Text style={styles.copy}>{event === 'sunrise' ? 'Sunrise' : 'Sunset'}</Text>
            <Text style={styles.time}>{day[event]}</Text>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', padding: 16, borderRadius: 24, gap: 4 },
  date: { fontFamily: FONTS.sansSemiBold, fontSize: 15, lineHeight: 22, color: COLORS.creamBg, textAlign: 'center' },
  title: { fontFamily: FONTS.serifBold, fontSize: 36, lineHeight: 44, textAlign: 'center', color: COLORS.creamBg },
  copy: { color: COLORS.creamBg, fontFamily: FONTS.sans, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  times: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, paddingTop: 12,
    borderTopWidth: 1, borderColor: OVERLAYS.white[0.12], gap: 8 },
  column: { flexGrow: 1, flexBasis: 120, alignItems: 'center' },
  time: { color: COLORS.creamBg, fontFamily: FONTS.sansSemiBold, fontSize: 18, lineHeight: 26, textAlign: 'center' },
});
