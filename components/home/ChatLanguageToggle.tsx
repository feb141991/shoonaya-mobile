import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, MIN_TOUCH_TARGET, themeColor } from '@/lib/constants';

type Props = {
  theme: ReturnType<typeof themeColor>;
  active: string;
  onSelect: (language: string) => void;
};

/** The reply-language buttons in the Dharma Mitra sheet. */
export function ChatLanguageToggle({ theme, active: activeLanguage, onSelect }: Props) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: theme.cardSoft,
        borderRadius: 999,
        padding: 2,
        borderWidth: 1,
        borderColor: theme.borderSoft,
      }}
    >
      {(['en', 'hi', 'pa'] as const).map((option) => {
        const active = activeLanguage === option;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={`Reply language ${option.toUpperCase()}`}
            accessibilityState={{ selected: active }}
            onPress={() => {
              onSelect(option);
              void Haptics.selectionAsync().catch(() => {});
            }}
            style={{
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 3,
              minWidth: MIN_TOUCH_TARGET,
              minHeight: MIN_TOUCH_TARGET,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? theme.brand : 'transparent',
            }}
          >
            <Text
              style={{
                fontFamily: FONTS.sansSemiBold,
                fontSize: 10,
                color: active ? COLORS.ink : theme.dim,
              }}
            >
              {option.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
