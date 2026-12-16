// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). Small form pieces shared by the Kutumb screen; no behaviour change.

import { themeColor, MIN_TOUCH_TARGET, FONTS, SHADOWS, COLORS, TYPE } from "@/lib/constants";
import { TextInput, Text, View, type KeyboardTypeOptions } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { PressableSurface } from "@/components/ui/PressableSurface";

export function Field({
  value,
  onChangeText,
  placeholder,
  theme,
  multiline = false,
  accessibilityLabel,
  maxLength,
  keyboardType,
  autoCorrect,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  theme: ReturnType<typeof themeColor>;
  multiline?: boolean;
  accessibilityLabel: string;
  maxLength?: number;
  keyboardType?: KeyboardTypeOptions;
  autoCorrect?: boolean;
}) {
  return (
    <TextInput
      accessibilityLabel={accessibilityLabel}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={theme.dim}
      maxLength={maxLength}
      keyboardType={keyboardType}
      autoCorrect={autoCorrect}
      multiline={multiline}
      textAlignVertical={multiline ? "top" : "center"}
      style={{
        minHeight: multiline ? 96 : MIN_TOUCH_TARGET,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 14,
        backgroundColor: theme.cardSoft,
        color: theme.text,
        paddingHorizontal: 14,
        paddingVertical: multiline ? 12 : 8,
        fontFamily: FONTS.sans,
        fontSize: 15,
      }}
    />
  );
}

export function ActionButton({
  label,
  onPress,
  theme,
  isDark,
  disabled = false,
  secondary = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  theme: ReturnType<typeof themeColor>;
  isDark: boolean;
  disabled?: boolean;
  secondary?: boolean;
  icon?: keyof typeof Feather.glyphMap;
}) {
  return (
    <PressableSurface
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      haptic="selection"
      style={{
        minHeight: MIN_TOUCH_TARGET,
        borderRadius: 15,
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: secondary ? theme.cardSoft : theme.brand,
        borderWidth: secondary ? 1 : 0,
        borderColor: theme.border,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        opacity: disabled ? 0.55 : 1,
        boxShadow: secondary
          ? undefined
          : isDark
            ? SHADOWS.sm.dark
            : SHADOWS.sm.light,
      }}
    >
      {icon ? (
        <Feather
          name={icon}
          size={16}
          color={secondary ? theme.text : COLORS.ink}
        />
      ) : null}
      <Text
        style={{ ...TYPE.label, color: secondary ? theme.text : COLORS.ink }}
      >
        {label}
      </Text>
    </PressableSurface>
  );
}

export function SectionHeading({
  title,
  action,
  onAction,
  theme,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  theme: ReturnType<typeof themeColor>;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10,
      }}
    >
      <Text style={{ ...TYPE.section, color: theme.brand }}>{title}</Text>
      {action && onAction ? (
        <PressableSurface
          onPress={onAction}
          haptic="selection"
          style={{ minHeight: MIN_TOUCH_TARGET, justifyContent: "center" }}
        >
          <Text style={{ ...TYPE.label, color: theme.brand }}>{action}</Text>
        </PressableSurface>
      ) : null}
    </View>
  );
}

export function Choice({
  label,
  accessibilityLabel = label,
  selected,
  onPress,
  theme,
}: {
  label: string;
  /** A fuller spoken name, where the short label is shared with another control. */
  accessibilityLabel?: string;
  selected: boolean;
  onPress: () => void;
  theme: ReturnType<typeof themeColor>;
}) {
  return (
    <PressableSurface
      accessibilityRole="button"
      // The tappable layer sits beside the text, not around it, so it needs the name itself.
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      haptic="selection"
      style={{
        minHeight: MIN_TOUCH_TARGET,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? theme.brand : theme.border,
        backgroundColor: selected ? theme.brandSoft : theme.cardSoft,
        paddingHorizontal: 12,
        justifyContent: "center",
      }}
    >
      <Text
        style={{ ...TYPE.caption, color: selected ? theme.brand : theme.dim }}
      >
        {label}
      </Text>
    </PressableSurface>
  );
}
