// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The signed-out card (Sign in to continue); no behaviour change.

import { Card } from "@/components/ui/Card";
import { View, Text } from "react-native";
import { TYPE, themeColor } from "@/lib/constants";
import { ActionButton } from "@/components/kul/KulFormParts";
import { type Dispatch, type SetStateAction } from "react";

export interface KulSignedOutCardProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  setAuthGateVisible: Dispatch<SetStateAction<boolean>>;
}

export function KulSignedOutCard({ isDark, theme, setAuthGateVisible }: KulSignedOutCardProps) {
  return (
    <Card
      elevated
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.border,
        gap: 12,
      }}
    >
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <Text style={{ fontSize: 30 }}>🏡</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
            Your family circle
          </Text>
          <Text style={{ ...TYPE.body, color: theme.dim, marginTop: 3 }}>
            Create a Kutumb or join your family with an invite code.
          </Text>
        </View>
      </View>
      <ActionButton
        label="Sign in to continue"
        icon="lock"
        onPress={() => setAuthGateVisible(true)}
        theme={theme}
        isDark={isDark}
      />
    </Card>
  );
}
