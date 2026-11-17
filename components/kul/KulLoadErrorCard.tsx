// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The "could not reach your family circle" card with Retry; no behaviour change.

import { Card } from "@/components/ui/Card";
import { COLORS, TYPE, themeColor } from "@/lib/constants";
import { Text } from "react-native";
import { ActionButton } from "@/components/kul/KulFormParts";

export interface KulLoadErrorCardProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  error: string;
  loadSnapshot: (userId: string, isPull?: boolean) => Promise<void>;
  currentUserId: string | null;
}

export function KulLoadErrorCard({ isDark, theme, error, loadSnapshot, currentUserId }: KulLoadErrorCardProps) {
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: COLORS.dangerBorder,
        gap: 12,
      }}
    >
      <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
        Could not load your family circle
      </Text>
      <Text style={{ ...TYPE.body, color: theme.dim }}>{error}</Text>
      <ActionButton
        label="Retry"
        icon="refresh-cw"
        secondary
        onPress={() => void loadSnapshot(currentUserId!, true)}
        theme={theme}
        isDark={isDark}
      />
    </Card>
  );
}
