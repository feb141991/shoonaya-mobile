// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The four Kutumb hub sections; no behaviour change.

import Feather from "@expo/vector-icons/Feather";

export type HubSection = "home" | "sabha" | "practice" | "family";

export const SECTIONS: Array<{
  id: HubSection;
  title: string;
  subtitle: string;
  icon: keyof typeof Feather.glyphMap;
}> = [
  { id: "home", title: "Home", subtitle: "Sanctuary", icon: "home" },
  { id: "sabha", title: "Sabha", subtitle: "Dialogue", icon: "message-circle" },
  { id: "practice", title: "Practice", subtitle: "Sadhana", icon: "check-circle" },
  { id: "family", title: "Vansh", subtitle: "Lineage", icon: "users" },
];
