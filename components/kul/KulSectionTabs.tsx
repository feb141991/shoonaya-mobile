// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The four-card section menu (Home, Sabha, Practice, Vansh); no behaviour change.

import { View, Text } from "react-native";
import { SECTIONS, type HubSection } from "@/components/kul/kulHubSections";
import { PressableSurface } from "@/components/ui/PressableSurface";
import { COLORS, TYPE, FONTS, themeColor } from "@/lib/constants";
import Feather from "@expo/vector-icons/Feather";
import { type Dispatch, type SetStateAction } from "react";

export interface KulSectionTabsProps {
  theme: ReturnType<typeof themeColor>;
  activeSection: HubSection;
  setActiveSection: Dispatch<SetStateAction<HubSection>>;
}

export function KulSectionTabs({ theme, activeSection, setActiveSection }: KulSectionTabsProps) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {SECTIONS.map((section) => {
        const selected = activeSection === section.id;
        return (
          <PressableSurface
            key={section.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => setActiveSection(section.id)}
            haptic="selection"
            style={{
              flex: 1,
              minHeight: 74,
              borderRadius: 18,
              borderWidth: selected ? 1.5 : 1,
              borderColor: selected ? theme.brand : theme.border,
              backgroundColor: selected ? theme.brandSoft : theme.card,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 10,
              paddingHorizontal: 4,
              gap: 4,
              shadowColor: selected ? theme.brand : COLORS.darkBg,
              shadowOpacity: selected ? 0.25 : 0.04,
              shadowRadius: selected ? 8 : 2,
              elevation: selected ? 3 : 1,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: selected ? theme.brand : theme.cardSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather
                name={section.icon}
                size={14}
                color={selected ? COLORS.onMediaWhite : theme.dim}
              />
            </View>
            <Text
              numberOfLines={1}
              style={{
                ...TYPE.label,
                fontSize: 12,
                fontFamily: selected ? FONTS.sansSemiBold : FONTS.sansMedium,
                color: selected ? theme.brand : theme.text,
                lineHeight: 15,
              }}
            >
              {section.title}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                ...TYPE.caption,
                fontSize: 9.5,
                color: selected ? theme.brand : theme.dim,
                lineHeight: 12,
              }}
            >
              {section.subtitle}
            </Text>
          </PressableSurface>
        );
      })}
    </View>
  );
}
