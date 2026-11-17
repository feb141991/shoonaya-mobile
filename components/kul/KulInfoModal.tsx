// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The "What is Kutumb" explanation sheet; no behaviour change.

import { Modal, Pressable, View, Text } from "react-native";
import { COLORS, RADII, TYPE, FONTS, themeColor } from "@/lib/constants";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { ActionButton } from "@/components/kul/KulFormParts";
import { type Dispatch, type SetStateAction } from "react";

export interface KulInfoModalProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  showKutumbInfo: boolean;
  setShowKutumbInfo: Dispatch<SetStateAction<boolean>>;
}

export function KulInfoModal({ isDark, theme, showKutumbInfo, setShowKutumbInfo }: KulInfoModalProps) {
  return (
    <Modal
      visible={showKutumbInfo}
      transparent
      animationType="fade"
      onRequestClose={() => setShowKutumbInfo(false)}
    >
      <Pressable
        onPress={() => setShowKutumbInfo(false)}
        style={{
          flex: 1,
          backgroundColor: COLORS.celebrationScrim,
          justifyContent: "center",
          alignItems: "center",
          padding: 20,
        }}
      >
        <Pressable
          onPress={(event) => event.stopPropagation()}
          style={{
            width: "100%",
            maxWidth: 360,
            borderRadius: RADII.xl,
            backgroundColor: theme.card,
            borderColor: theme.border,
            borderWidth: 1,
            padding: 22,
            gap: 12,
            shadowColor: COLORS.black,
            shadowOpacity: 0.25,
            shadowRadius: 16,
            elevation: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              <Text style={{ fontSize: 20 }}>🪔</Text>
              <Text style={{ ...TYPE.title, color: theme.text, fontFamily: FONTS.serifBold, flex: 1, lineHeight: 24 }}>
                Kutumb · कुटुम्ब
              </Text>
            </View>
            <PressableSurface
              accessibilityLabel="Close"
              onPress={() => setShowKutumbInfo(false)}
              style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: theme.cardSoft, alignItems: "center", justifyContent: "center" }}
            >
              <Feather name="x" size={16} color={theme.dim} />
            </PressableSurface>
          </View>

          <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>
            Sacred Family Sanctuary & Lineage
          </Text>

          <Text style={{ ...TYPE.body, color: theme.text, lineHeight: 22 }}>
            <Text style={{ fontFamily: FONTS.sansSemiBold, color: theme.brandStrong }}>Kutumba</Text> is the ancient Sanskrit term for the sacred household, family clan, and spiritual hearth, celebrated in the timeless adage <Text style={{ fontFamily: FONTS.serifBold, fontStyle: "italic" }}>Vasudhaiva Kutumbakam</Text> (&quot;The world is one family&quot;).
          </Text>

          <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 18, borderTopWidth: 1, borderTopColor: theme.borderSoft, paddingTop: 10 }}>
            In Shoonaya, your Kutumb is a private generational sanctuary to preserve ancestral lineage (Vansh), share daily practice (Japa &amp; Nitya Karma), and nurture shared sacred roots.
          </Text>

          <ActionButton
            label="Understood"
            onPress={() => setShowKutumbInfo(false)}
            theme={theme}
            isDark={isDark}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
