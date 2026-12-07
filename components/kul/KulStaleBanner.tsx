// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The "you are viewing a saved family snapshot" banner with Refresh; no behaviour change.

import { Card } from "@/components/ui/Card";
import { Text } from "react-native";
import { TYPE, themeColor } from "@/lib/constants";
import { ActionButton } from "@/components/kul/KulFormParts";

export interface KulStaleBannerProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  refreshing: boolean;
  error: string | null;
  loadSnapshot: (userId: string, isPull?: boolean) => Promise<void>;
  currentUserId: string | null;
}

export function KulStaleBanner({
  isDark,
  theme,
  refreshing,
  error,
  loadSnapshot,
  currentUserId,
}: KulStaleBannerProps) {
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: theme.cardSoft,
        borderColor: theme.border,
        gap: 10,
      }}
    >
      <Text style={{ ...TYPE.body, color: theme.text }}>
        {error ?? "You’re viewing a saved family snapshot. Messages and date calculations may be out of date."}
      </Text>
      <ActionButton
        label={refreshing ? "Refreshing…" : "Refresh family circle"}
        icon="refresh-cw"
        secondary
        disabled={refreshing}
        onPress={() => void loadSnapshot(currentUserId!, true)}
        theme={theme}
        isDark={isDark}
      />
    </Card>
  );
}
