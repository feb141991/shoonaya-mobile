import { Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

import { COLORS, FONTS, RADII, themeColor } from '@/lib/constants';
import type { LocationFailureCode } from '@/lib/locationSync';

type Words = { title: string; titleHi: string; message: string; messageHi: string };

const BLOCKED: Words = {
  title: 'Location not enabled',
  titleHi: 'स्थान अनुमति नहीं मिली',
  message: 'Location is blocked in device settings. Open Settings to enable it, or choose Not now and add your city later.',
  messageHi: 'डिवाइस सेटिंग्स में स्थान बंद है। उसे चालू करने के लिए सेटिंग्स खोलें, या "अभी नहीं" चुनकर शहर बाद में जोड़ें।',
};

// Each failure says what happened. "Not enabled" is only true when permission was refused.
const BY_FAILURE: Record<LocationFailureCode, Words> = {
  permission: {
    title: 'Location not enabled',
    titleHi: 'स्थान अनुमति नहीं मिली',
    message: 'Location was not allowed. You can try again, or choose Not now and add your city in Settings later.',
    messageHi: 'स्थान की अनुमति नहीं मिली। आप फिर से प्रयास कर सकते हैं, या "अभी नहीं" चुनकर शहर बाद में सेटिंग्स में जोड़ें।',
  },
  no_position: {
    title: 'We could not find your location',
    titleHi: 'आपका स्थान नहीं मिल सका',
    message: 'Your phone did not return a position. Check that Location Services are on and try again, or choose Not now and add your city in Settings later.',
    messageHi: 'आपके फ़ोन से स्थान नहीं मिला। देखें कि लोकेशन सेवा चालू है और फिर से प्रयास करें, या "अभी नहीं" चुनकर शहर बाद में सेटिंग्स में जोड़ें।',
  },
  no_city: {
    title: 'We could not find your city',
    titleHi: 'आपका शहर नहीं मिल सका',
    message: 'Your position was found, but the city could not be looked up just now. Try again, or choose Not now and add your city in Settings later.',
    messageHi: 'आपका स्थान मिल गया, पर शहर अभी पता नहीं चल सका। फिर से प्रयास करें, या "अभी नहीं" चुनकर शहर बाद में सेटिंग्स में जोड़ें।',
  },
  failed: {
    title: 'Location could not be set up',
    titleHi: 'स्थान सेट नहीं हो सका',
    message: 'You can try again, or choose Not now and add your city in Settings later.',
    messageHi: 'आप फिर से प्रयास कर सकते हैं, या "अभी नहीं" चुनकर शहर बाद में सेटिंग्स में जोड़ें।',
  },
};

// The body of onboarding's location step: why it is asked, then what happened. The buttons stay with the screen.
export function LocationStep({ isHindi, isDark, accent, found, failure, canAskAgain }: {
  isHindi: boolean;
  isDark: boolean;
  accent: string;
  found: { city: string; country?: string | null } | null;
  failure: LocationFailureCode | null;
  canAskAgain: boolean;
}) {
  const theme = themeColor(isDark);
  const text = theme.text;
  const wellBg = isDark ? COLORS.selectionWellDark : COLORS.selectionWellLight;
  const translated = (english: string, hindi: string) => (isHindi ? hindi : english);
  const place = found ? [found.city, found.country].filter(Boolean).join(', ') : '';
  const problem = failure ? (canAskAgain ? BY_FAILURE[failure] : BLOCKED) : null;

  return (
    <>
      <Text style={{ fontFamily: isHindi ? FONTS.devanagari : FONTS.sans, fontSize: 15, lineHeight: isHindi ? 23 : 21, color: theme.dim }}>
        {translated(
          'Your city keeps Panchang, sunrise-based timings and Brahma Muhurta reminders accurate to where you actually are. You can change this anytime in Settings.',
          'आपका शहर पंचांग, सूर्योदय-आधारित समय और ब्रह्म मुहूर्त स्मरण को आपके वास्तविक स्थान के अनुसार सटीक रखता है। इसे कभी भी सेटिंग्स में बदला जा सकता है।'
        )}
      </Text>
      <View style={{ borderRadius: RADII.xl, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card, padding: 20, gap: 16 }}>
        {[
          { icon: 'sunrise' as const, label: translated('Accurate sunrise, sunset and Panchang timings', 'सटीक सूर्योदय, सूर्यास्त और पंचांग समय') },
          { icon: 'sun' as const, label: translated('Brahma Muhurta wake-up reminder at your real dawn', 'आपके वास्तविक भोर पर ब्रह्म मुहूर्त स्मरण') },
          { icon: 'calendar' as const, label: translated('Festival and sacred day dates for your region', 'आपके क्षेत्र के लिए पर्व और पावन दिवस') },
        ].map((item) => (
          <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: wellBg }}>
              <Feather name={item.icon} size={16} color={accent} />
            </View>
            <Text style={{ flex: 1, fontFamily: isHindi ? FONTS.devanagari : FONTS.sansMedium, fontSize: 14, lineHeight: isHindi ? 21 : 20, color: text }}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
      {found ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: RADII.lg, borderWidth: 1, borderColor: COLORS.successBorder, backgroundColor: COLORS.successBg, padding: 14 }}
        >
          <Feather name="check-circle" size={18} color={COLORS.success} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: isHindi ? FONTS.devanagariBold : FONTS.sansSemiBold, fontSize: 14, lineHeight: isHindi ? 21 : 20, color: text }}>
              {translated(`Found: ${place}`, `मिल गया: ${place}`)}
            </Text>
            <Text style={{ fontFamily: isHindi ? FONTS.devanagari : FONTS.sans, fontSize: 12, lineHeight: 18, color: theme.dim }}>
              {translated('Choose Continue to use this city.', 'इस शहर को रखने के लिए "आगे बढ़ें" चुनें।')}
            </Text>
          </View>
        </View>
      ) : null}
      {problem ? (
        <View style={{ borderRadius: RADII.lg, borderWidth: 1, borderColor: COLORS.dangerBorder, backgroundColor: COLORS.dangerBg, padding: 14, gap: 4 }}>
          <Text style={{ fontFamily: isHindi ? FONTS.devanagariBold : FONTS.sansSemiBold, fontSize: 13, lineHeight: isHindi ? 19 : undefined, color: COLORS.danger }}>
            {translated(problem.title, problem.titleHi)}
          </Text>
          <Text style={{ fontFamily: isHindi ? FONTS.devanagari : FONTS.sans, fontSize: 12, lineHeight: 18, color: COLORS.danger }}>
            {translated(problem.message, problem.messageHi)}
          </Text>
          {__DEV__ && failure === 'no_position' ? (
            <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 18, color: theme.dim }}>
              Testing in a simulator? It has no position until you set one: Features → Location → Custom Location.
            </Text>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
