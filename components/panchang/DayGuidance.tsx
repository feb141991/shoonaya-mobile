import { Text, View } from 'react-native';

import { FEATURE_COLORS, FONTS, themeColor } from '@/lib/constants';

/** The Panchang screen can show any date, so the heading says "Today" only when that date is today. */
export function DayGuidance({ isToday, paksha, isDark = true }: { isToday: boolean; paksha: string; isDark?: boolean }) {
  const theme = themeColor(isDark);
  return (
    <View
      style={{
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: isDark ? FEATURE_COLORS.panchang.guidanceSurface : theme.brandSoft,
        borderWidth: 1,
        borderColor: isDark ? FEATURE_COLORS.panchang.guidanceBorder : theme.premiumBorder,
      }}
    >
      <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 18, color: isDark ? FEATURE_COLORS.panchang.guidanceText : theme.text }}>
        <Text style={{ fontFamily: FONTS.sansSemiBold, color: isDark ? FEATURE_COLORS.panchang.guidanceHeading : theme.brandStrong }}>
          {isToday ? 'Today’s guidance: ' : 'Guidance for this day: '}
        </Text>
        {paksha === 'Shukla'
          ? 'Shukla Paksha — auspicious for new beginnings, prayers, and blessings. Act and grow.'
          : 'Krishna Paksha — quiet reflection. Focus on purification, ancestral gratitude, and inward practices.'}
      </Text>
    </View>
  );
}
