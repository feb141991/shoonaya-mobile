import { Pressable, Switch, Text, View } from 'react-native';
import { FONTS, RADII } from '@/lib/constants';
import { emailWordingCopy, type EmailWordingVersion } from '@/lib/emailConsentCopy';

type Props = {
  value: boolean;
  onChange: (value: boolean) => void;
  wording: EmailWordingVersion;
  isHindi: boolean;
  text: string;
  dim: string;
  border: string;
  cardBg: string;
  brand: string;
};

export function EmailOptInCard({ value, onChange, wording, isHindi, text, dim, border, cardBg, brand }: Props) {
  const label = isHindi ? 'Shoonaya से कभी-कभार ईमेल' : 'Occasional email from Shoonaya';
  const hint = isHindi ? 'वैकल्पिक। आप चालू न करें तो बंद रहेगा।' : 'Optional. Off unless you turn it on.';
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch"
      accessibilityState={{ checked: value }} accessibilityLabel={label} accessibilityHint={hint}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderRadius: RADII.xl,
        borderWidth: 1, borderColor: border, backgroundColor: cardBg, paddingVertical: 12, paddingHorizontal: 16 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: isHindi ? FONTS.devanagariBold : FONTS.sansSemiBold, fontSize: 14, lineHeight: isHindi ? 21 : undefined, color: text }}>{label}</Text>
        <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 18, color: dim }}>
          {emailWordingCopy(wording, 'en').newsletter.help}
        </Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: brand }} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
    </Pressable>
  );
}
