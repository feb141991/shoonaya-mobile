// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The create-or-join cards shown to someone with no Kutumb yet; no behaviour change.

import { Card } from "@/components/ui/Card";
import { View, Text } from "react-native";
import { TYPE, themeColor } from "@/lib/constants";
import { Field, ActionButton } from "@/components/kul/KulFormParts";
import { EMOJIS } from "@/lib/kulScreenData";
import { PressableSurface } from "@/components/ui/PressableSurface";
import { type Dispatch, type SetStateAction } from "react";

export interface KulSetupCardsProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  working: boolean;
  newKulName: string;
  setNewKulName: Dispatch<SetStateAction<string>>;
  newKulEmoji: string;
  setNewKulEmoji: Dispatch<SetStateAction<string>>;
  inviteCode: string;
  setInviteCode: Dispatch<SetStateAction<string>>;
  handleCreateKul: () => Promise<void>;
  handleJoinKul: () => Promise<void>;
}

export function KulSetupCards({
  isDark,
  theme,
  working,
  newKulName,
  setNewKulName,
  newKulEmoji,
  setNewKulEmoji,
  inviteCode,
  setInviteCode,
  handleCreateKul,
  handleJoinKul,
}: KulSetupCardsProps) {
  return (
    <>
      <Card
        elevated
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 14,
        }}
      >
        <View
          style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <Text style={{ fontSize: 30 }}>🏡</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
              Start your Kutumb (कुटुम्ब)
            </Text>
            <Text
              style={{ ...TYPE.body, color: theme.dim, marginTop: 3 }}
            >
              Bring family practice, meaningful dates, and stories
              together in a private circle.
            </Text>
          </View>
        </View>
        <Field
          accessibilityLabel="Kutumb family name"
          value={newKulName}
          onChangeText={setNewKulName}
          placeholder="For example, Sharma Family"
          theme={theme}
          maxLength={60}
        />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {EMOJIS.map((emoji) => (
            <PressableSurface
              key={emoji}
              accessibilityLabel={`Choose ${emoji} family emblem`}
              accessibilityState={{ selected: newKulEmoji === emoji }}
              onPress={() => setNewKulEmoji(emoji)}
              haptic="selection"
              style={{
                width: 48,
                height: 48,
                minHeight: 48,
                borderRadius: 24,
                borderWidth: 1,
                borderColor:
                  newKulEmoji === emoji ? theme.brand : theme.border,
                backgroundColor:
                  newKulEmoji === emoji
                    ? theme.brandSoft
                    : theme.cardSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 22 }}>{emoji}</Text>
            </PressableSurface>
          ))}
        </View>
        <ActionButton
          label={working ? "Creating…" : "Create Kutumb"}
          icon="plus"
          disabled={working}
          onPress={() => void handleCreateKul()}
          theme={theme}
          isDark={isDark}
        />
      </Card>
      <Card
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 12,
        }}
      >
        <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
          Already have an invite?
        </Text>
        <Text style={{ ...TYPE.body, color: theme.dim }}>
          Enter the code shared by your family guardian.
        </Text>
        <Field
          accessibilityLabel="Kutumb invite code"
          value={inviteCode}
          onChangeText={(value) => setInviteCode(value.toUpperCase())}
          placeholder="Invite code"
          theme={theme}
          maxLength={16}
        />
        <ActionButton
          label={working ? "Joining…" : "Join Kutumb"}
          icon="log-in"
          disabled={working}
          onPress={() => void handleJoinKul()}
          theme={theme}
          isDark={isDark}
          secondary
        />
      </Card>
    </>
  );
}
