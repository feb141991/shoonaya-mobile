import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { MIN_TOUCH_TARGET, RADII, TYPE, type themeColor } from '@/lib/constants';
import { askToAddWidget, widgetsAvailable, type AnyWidgetName } from '@/lib/widgets/surface';

const COPY = {
  en: {
    title: 'Add a home screen widget',
    ios: 'Press and hold an empty spot on your home screen, tap Edit, then Add Widget, and search for Shoonaya. You can also add one to your lock screen.',
    android: 'See your next vrat or festival without opening the app.',
    privacy: 'Anyone who can see your screen can see the widget. The Japa widget is for the home screen only, never the lock screen.',
    small: 'Next day', wide: 'Coming up', veer: 'Dharm Veer', panchang: 'Panchang', sun: 'Sun', japa: 'Japa',
    manual: 'Your phone could not add it from here. Press and hold an empty spot on your home screen, tap Widgets, and look for Shoonaya.',
  },
  hi: {
    title: 'होम स्क्रीन विजेट जोड़ें',
    ios: 'होम स्क्रीन की खाली जगह दबाकर रखें, Edit और फिर Add Widget चुनें, और Shoonaya खोजें। इसे लॉक स्क्रीन पर भी जोड़ सकते हैं।',
    android: 'ऐप खोले बिना अपना अगला व्रत या पर्व देखें।',
    privacy: 'जो आपकी स्क्रीन देख सकता है, वह विजेट भी देख सकता है। जप विजेट केवल होम स्क्रीन के लिए है, लॉक स्क्रीन के लिए नहीं।',
    small: 'अगला दिन', wide: 'आने वाले दिन', veer: 'धर्म वीर', panchang: 'पंचांग', sun: 'सूर्य', japa: 'जप',
    manual: 'यहाँ से विजेट नहीं जुड़ सका। होम स्क्रीन की खाली जगह दबाकर रखें, Widgets चुनें और Shoonaya खोजें।',
  },
} as const;

/** Shown only in a build that has the widgets. */
export function AddWidgetCard({ theme, language }: { theme: ReturnType<typeof themeColor>; language: string }) {
  const [needsManual, setNeedsManual] = useState(false);
  if (!widgetsAvailable) return null;
  const copy = language === 'hi' ? COPY.hi : COPY.en;
  const add = async (name: AnyWidgetName) => {
    const asked = await askToAddWidget(name).catch(() => false);
    setNeedsManual(!asked);
  };
  return (
    <Card tone="auto" style={{ backgroundColor: theme.card, borderColor: theme.border, padding: 18, gap: 8 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.label, color: theme.text }}>{copy.title}</Text>
      <Text style={{ ...TYPE.caption, color: theme.dim }}>{Platform.OS === 'ios' ? copy.ios : copy.android}</Text>
      <Text style={{ ...TYPE.caption, color: theme.dim }}>{copy.privacy}</Text>
      {Platform.OS === 'android' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
          {([['NextDayWidget', copy.small], ['ComingUpWidget', copy.wide], ['DharmVeerWidget', copy.veer], ['PanchangWidget', copy.panchang], ['SunWidget', copy.sun], ['JapaWidget', copy.japa]] as const).map(([name, label]) => (
            <PressableSurface
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`${copy.title}: ${label}`}
              onPress={() => void add(name)}
              style={{ flexGrow: 1, flexBasis: '30%', minHeight: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', borderRadius: RADII.pill, backgroundColor: theme.brandSoft, paddingHorizontal: 12 }}
            >
              <Text style={{ ...TYPE.label, color: theme.brand, textAlign: 'center' }}>{label}</Text>
            </PressableSurface>
          ))}
        </View>
      ) : null}
      {needsManual ? <Text accessibilityLiveRegion="polite" style={{ ...TYPE.caption, color: theme.text }}>{copy.manual}</Text> : null}
    </Card>
  );
}
