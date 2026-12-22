import { Text, View } from 'react-native';

import { FEATURE_COLORS, FONTS } from '@/lib/constants';

/** The Panchang screen can show any date, so the heading says "Today" only when that date is today. */
export function DayGuidance({ isToday, paksha }: { isToday: boolean; paksha: string }) {
  return (
    <View style={{ borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: FEATURE_COLORS.panchang.guidanceSurface, borderWidth: 1, borderColor: FEATURE_COLORS.panchang.guidanceBorder }}>
      <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 18, color: FEATURE_COLORS.panchang.guidanceText }}>
        <Text style={{ fontFamily: FONTS.sansSemiBold, color: FEATURE_COLORS.panchang.guidanceHeading }}>{isToday ? 'Today’s guidance: ' : 'Guidance for this day: '}</Text>
        {paksha === 'Shukla'
          ? 'Shukla Paksha — auspicious for new beginnings, prayers, and blessings. Act and grow.'
          : 'Krishna Paksha — quiet reflection. Focus on purification, ancestral gratitude, and inward practices.'}
      </Text>
    </View>
  );
}
