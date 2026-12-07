// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The Kutumb header card: name, emoji, rename, members, invite; no behaviour change.

import { Card } from "@/components/ui/Card";
import { View, Text, TextInput, ActivityIndicator } from "react-native";
import { TYPE, FONTS, COLORS, MIN_TOUCH_TARGET, themeColor } from "@/lib/constants";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { type KulSnapshot } from "@/lib/kul";
import { type Dispatch, type SetStateAction } from "react";

export interface KulHeaderCardProps {
  theme: ReturnType<typeof themeColor>;
  snapshot: KulSnapshot;
  setShowInviteModal: Dispatch<SetStateAction<boolean>>;
  working: boolean;
  isEditingKulName: boolean;
  setIsEditingKulName: Dispatch<SetStateAction<boolean>>;
  editedKulName: string;
  setEditedKulName: Dispatch<SetStateAction<string>>;
  setShowKutumbInfo: Dispatch<SetStateAction<boolean>>;
  kul: NonNullable<KulSnapshot["kul"]>;
  handleSaveKulName: () => Promise<void>;
}

export function KulHeaderCard({
  theme,
  snapshot,
  setShowInviteModal,
  working,
  isEditingKulName,
  setIsEditingKulName,
  editedKulName,
  setEditedKulName,
  setShowKutumbInfo,
  kul,
  handleSaveKulName,
}: KulHeaderCardProps) {
  return (
    <Card
      elevated
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.premiumBorder,
        gap: 14,
      }}
    >
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <View
          style={{
            width: 54,
            height: 54,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.brandSoft,
          }}
        >
          <Text style={{ fontSize: 28 }}>{kul.avatarEmoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          {/* Kutumb eyebrow with English meaning and (i) info button */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.serifBold, lineHeight: 18 }}>
              Kutumb (कुटुम्ब)
            </Text>
            <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 18 }}>
              · Family Sanctuary
            </Text>
            <PressableSurface
              accessibilityRole="button"
              accessibilityLabel="About Kutumb"
              accessibilityHint="Learn about Kutumb and its meaning"
              onPress={() => setShowKutumbInfo(true)}
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: theme.brandSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="info" size={11} color={theme.brand} />
            </PressableSurface>
          </View>
          {isEditingKulName ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput
                value={editedKulName}
                onChangeText={setEditedKulName}
                style={{
                  flex: 1,
                  ...TYPE.title,
                  lineHeight: 28,
                  color: theme.text,
                  borderBottomWidth: 1.5,
                  borderColor: theme.brand,
                  paddingVertical: 2,
                }}
                placeholder="Family circle name"
                placeholderTextColor={theme.dim}
                autoFocus
                maxLength={60}
              />
              <PressableSurface
                accessibilityLabel="Save family name"
                onPress={handleSaveKulName}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: theme.brand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
                disabled={working || !editedKulName.trim()}
              >
                {working ? (
                  <ActivityIndicator size="small" color={COLORS.onMediaWhite} />
                ) : (
                  <Feather name="check" size={16} color={COLORS.onMediaWhite} />
                )}
              </PressableSurface>
              <PressableSurface
                accessibilityLabel="Cancel editing family name"
                onPress={() => setIsEditingKulName(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: theme.cardSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="x" size={16} color={theme.dim} />
              </PressableSurface>
            </View>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text
                style={{ ...TYPE.hero, color: theme.text, flex: 1, lineHeight: 32 }}
                numberOfLines={2}
              >
                {kul.name}
              </Text>
              {snapshot.role === "guardian" && (
                <PressableSurface
                  accessibilityLabel="Edit family name"
                  onPress={() => {
                    setEditedKulName(kul.name);
                    setIsEditingKulName(true);
                  }}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: theme.brandSoft,
                  }}
                >
                  <Feather name="edit-2" size={14} color={theme.brand} />
                </PressableSurface>
              )}
            </View>
          )}
          <Text
            style={{ ...TYPE.caption, color: theme.dim, marginTop: 2, lineHeight: 18 }}
          >
            {snapshot.members.length} family{" "}
            {snapshot.members.length === 1 ? "member" : "members"} ·{" "}
            {snapshot.role === "guardian" ? "Guardian" : "Member"}
          </Text>
        </View>
      </View>
      {snapshot.role === "guardian" && (
        <View
          style={{
            borderRadius: 16,
            padding: 12,
            backgroundColor: theme.cardSoft,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>
              Family invitation link & QR
            </Text>
            <Text
              selectable
              style={{
                ...TYPE.label,
                color: theme.text,
                letterSpacing: 1.2,
                marginTop: 2,
              }}
            >
              {kul.inviteCode ? `Code: ${kul.inviteCode}` : "Share Link"}
            </Text>
          </View>
          <PressableSurface
            accessibilityLabel="Open universal invite link and QR modal"
            onPress={() => setShowInviteModal(true)}
            haptic="selection"
            style={{
              minHeight: MIN_TOUCH_TARGET,
              borderRadius: 12,
              paddingHorizontal: 14,
              backgroundColor: theme.brand,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Feather name="share-2" size={16} color={COLORS.ink} />
            <Text style={{ ...TYPE.label, color: COLORS.ink }}>
              Invite
            </Text>
          </PressableSurface>
        </View>
      )}
    </Card>
  );
}
