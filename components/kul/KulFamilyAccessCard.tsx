// Split out of KulFamilySection (file-size split, AGENTS.md section 32, 2026-11-17). That section was unreachable since 27b0127 (2026-11-06); this card is mounted again in the Kutumb hub's Home section. The JSX is the original, unchanged.

import { Card } from "@/components/ui/Card";
import { SectionHeading, ActionButton } from "@/components/kul/KulFormParts";
import { Text } from "react-native";
import { TYPE, themeColor } from "@/lib/constants";

export interface KulFamilyAccessCardProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  working: boolean;
  leaveFamilyCircle: () => void;
}

export function KulFamilyAccessCard({
  isDark,
  theme,
  working,
  leaveFamilyCircle,
}: KulFamilyAccessCardProps) {
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.border,
        gap: 10,
      }}
    >
      <SectionHeading title="Family access" theme={theme} />
      <Text style={{ ...TYPE.caption, color: theme.dim }}>A Kutumb has one guardian. If a guardian leaves, the oldest remaining member is promoted. The last member leaving deletes the private family space.</Text>
      <ActionButton label="Leave Kutumb" icon="log-out" secondary onPress={leaveFamilyCircle} theme={theme} isDark={isDark} disabled={working} />
    </Card>
  );
}
