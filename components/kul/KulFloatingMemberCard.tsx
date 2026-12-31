// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The selected-member card floating over the Vansh canvas; no behaviour change.

import { Pressable, View, Text } from "react-native";
import { RADII, FONTS, COLORS, TYPE, MIN_TOUCH_TARGET, themeColor } from "@/lib/constants";
import { getKinshipTier } from "@/lib/kinship";
import { type KinshipTipRequest } from "@/lib/vanshKinshipTip";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { type KulSnapshot, type KulFamilyMember } from "@/lib/kul";
import { type Dispatch, type SetStateAction } from "react";
import { type LayoutVanshNode } from "@/lib/vanshLayout";

export interface KulFloatingMemberCardProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  snapshot: KulSnapshot;
  setSelectedFamilyMemberId: Dispatch<SetStateAction<string | null>>;
  selectedFamilyMember: KulFamilyMember;
  selectedTreeNode: LayoutVanshNode | null;
  beginEditFamilyMember: (member: KulSnapshot["familyMembers"][number]) => void;
  removeFamilyRecord: (member: KulSnapshot["familyMembers"][number]) => void;
  selectedHeritageLabel: string | null;
  /** Opens the generation tip for the selected member on the canvas. */
  onShowKinshipTip?: (tip: KinshipTipRequest) => void;
}

export function KulFloatingMemberCard({
  isDark,
  theme,
  snapshot,
  setSelectedFamilyMemberId,
  selectedFamilyMember,
  selectedTreeNode,
  beginEditFamilyMember,
  removeFamilyRecord,
  selectedHeritageLabel,
  onShowKinshipTip,
}: KulFloatingMemberCardProps) {
  return (
    <View
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: 24,
        zIndex: 30,
        borderRadius: RADII.lg,
        borderWidth: 1.5,
        borderColor: theme.brand,
        backgroundColor: theme.card,
        padding: 14,
        gap: 10,
        shadowColor: theme.brand,
        shadowOpacity: isDark ? 0.25 : 0.12,
        shadowRadius: 12,
        elevation: 6,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View
              style={{
                backgroundColor: theme.brandSoft,
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 6,
              }}
            >
              <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, color: theme.brand, lineHeight: 14 }}>
                Gen {selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1}
              </Text>
            </View>
            <Pressable
              onPress={() => onShowKinshipTip?.({ memberId: selectedFamilyMember.id, generation: selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1 })}
              disabled={!onShowKinshipTip}
              accessibilityRole={onShowKinshipTip ? "button" : undefined}
              accessibilityLabel={onShowKinshipTip ? `About ${getKinshipTier(selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1).label}, generation ${selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1}` : undefined}
              hitSlop={{ top: 13, bottom: 13, left: 6, right: 6 }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: theme.brandSoft,
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: theme.borderSoft,
              }}
            >
              <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, color: theme.brand, lineHeight: 14 }}>
                {getKinshipTier(selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1).label}
              </Text>
              {onShowKinshipTip ? <Feather name="info" size={10} color={theme.brand} /> : null}
            </Pressable>
            {!selectedFamilyMember.is_alive ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  paddingHorizontal: 6,
                  paddingVertical: 1.5,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: theme.borderSoft,
                  backgroundColor: theme.brandSoft,
                }}
              >
                <Text style={{ fontSize: 10 }}>🪔</Text>
                <Text style={{ fontFamily: FONTS.serifBold, fontSize: 10, color: theme.brandStrong, lineHeight: 14 }}>
                  स्मृति (Pitru)
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success }} />
                <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 16 }}>Living</Text>
              </View>
            )}
          </View>
          <Text style={{ fontFamily: FONTS.serifBold, fontSize: 16, color: theme.text, marginTop: 2, lineHeight: 22 }}>
            {selectedFamilyMember.name}
          </Text>
          <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 16 }}>
            {selectedFamilyMember.role || "Family member"} · Generation {selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1}
            {selectedFamilyMember.generation == null ? " (inferred from family links)" : ""}
            {selectedTreeNode && selectedFamilyMember.generation != null && selectedFamilyMember.generation !== selectedTreeNode.generation ? ` (recorded as ${selectedFamilyMember.generation}; adjusted to keep the parent link downward)` : ""}
            {selectedFamilyMember.is_alive ? " · Living" : " · Remembered"}
            {selectedFamilyMember.linked_user_id ? " · On Shoonaya" : ""}
          </Text>
          {selectedHeritageLabel ? (
            <Text style={{ fontFamily: FONTS.sansMedium, fontSize: 11, color: theme.brand, marginTop: 2, lineHeight: 15 }}>
              {selectedHeritageLabel}
            </Text>
          ) : null}
        </View>
        <PressableSurface
          accessibilityRole="button"
          accessibilityLabel={`Clear selection for ${selectedFamilyMember.name}`}
          onPress={() => setSelectedFamilyMemberId(null)}
          style={{ minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}
        >
          <Feather name="x" size={17} color={theme.dim} />
        </PressableSurface>
      </View>

      {!selectedFamilyMember.is_alive ? (
        <View
          style={{
            backgroundColor: theme.brandSoft,
            borderRadius: RADII.sm,
            padding: 8,
            borderLeftWidth: 3,
            borderLeftColor: theme.brand,
          }}
        >
          <Text style={{ fontFamily: FONTS.sansMedium, fontSize: 11, color: theme.brandStrong, lineHeight: 15 }}>
            आदरणीय पूर्वज · Sacred Pitru Smriti preserved in Kutumb Vansh.
          </Text>
        </View>
      ) : null}

      {snapshot.role === "guardian" ? (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
          <PressableSurface
            accessibilityRole="button"
            accessibilityLabel={`Edit ${selectedFamilyMember.name}`}
            onPress={() => beginEditFamilyMember(selectedFamilyMember)}
            style={{ minHeight: MIN_TOUCH_TARGET, flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: RADII.md, borderWidth: 1, borderColor: theme.brand, backgroundColor: theme.brandSoft, paddingHorizontal: 10 }}
          >
            <Feather name="edit-2" size={15} color={theme.brand} />
            <Text style={{ ...TYPE.caption, fontFamily: FONTS.sansSemiBold, color: theme.brand, lineHeight: 16 }}>Edit person</Text>
          </PressableSurface>
          <PressableSurface
            accessibilityRole="button"
            accessibilityLabel={`Remove ${selectedFamilyMember.name} from family tree`}
            onPress={() => removeFamilyRecord(selectedFamilyMember)}
            style={{ minHeight: MIN_TOUCH_TARGET, flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: RADII.md, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 10 }}
          >
            <Feather name="trash-2" size={15} color={theme.dim} />
            <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 16 }}>Remove</Text>
          </PressableSurface>
        </View>
      ) : null}
    </View>
  );
}
