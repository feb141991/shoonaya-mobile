// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The Gotra & Parampara sheet; no behaviour change.

import { Modal, Pressable, View, Text, ScrollView } from "react-native";
import { COLORS, RADII, TYPE, FONTS, MIN_TOUCH_TARGET, themeColor } from "@/lib/constants";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { Field, Choice, ActionButton } from "@/components/kul/KulFormParts";
import { type KulSnapshot, type KulLineage, type KulMonthSystem } from "@/lib/kul";
import { type Dispatch, type SetStateAction } from "react";

export interface KulLineageModalProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  snapshot: KulSnapshot;
  working: boolean;
  showLineageForm: boolean;
  setShowLineageForm: Dispatch<SetStateAction<boolean>>;
  lineageDraft: KulLineage | null;
  setLineageDraft: Dispatch<SetStateAction<KulLineage | null>>;
  calendarLabel: string;
  setCalendarLabel: Dispatch<SetStateAction<string>>;
  calendarTimezone: string;
  setCalendarTimezone: Dispatch<SetStateAction<string>>;
  calendarMonthSystem: KulMonthSystem;
  setCalendarMonthSystem: Dispatch<SetStateAction<KulMonthSystem>>;
  kul: KulSnapshot["kul"];
  beginEditLineage: () => void;
  saveLineage: () => Promise<void>;
  copyLineageForSankalpa: () => Promise<void>;
}

export function KulLineageModal({
  isDark,
  theme,
  snapshot,
  working,
  showLineageForm,
  setShowLineageForm,
  lineageDraft,
  setLineageDraft,
  calendarLabel,
  setCalendarLabel,
  calendarTimezone,
  setCalendarTimezone,
  calendarMonthSystem,
  setCalendarMonthSystem,
  kul,
  beginEditLineage,
  saveLineage,
  copyLineageForSankalpa,
}: KulLineageModalProps) {
  return (
    <Modal
      transparent
      animationType="slide"
      visible={showLineageForm}
      onRequestClose={() => setShowLineageForm(false)}
    >
      <Pressable
        style={{
          flex: 1,
          backgroundColor: COLORS.familyModalScrim,
          justifyContent: "flex-end",
        }}
        onPress={() => setShowLineageForm(false)}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: theme.card,
            borderTopLeftRadius: RADII.xl,
            borderTopRightRadius: RADII.xl,
            borderWidth: 1,
            borderColor: theme.border,
            padding: 20,
            maxHeight: "85%",
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ ...TYPE.cardHeading, color: theme.text, fontFamily: FONTS.serifBold, lineHeight: 24 }}>
              Kul Parampara & Gotra
            </Text>
            <PressableSurface
              accessibilityRole="button"
              accessibilityLabel="Close lineage modal"
              onPress={() => setShowLineageForm(false)}
              style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: theme.cardSoft }}
            >
              <Feather name="x" size={18} color={theme.dim} />
            </PressableSurface>
          </View>

          <ScrollView style={{ maxHeight: 450 }} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
            {snapshot.role === "guardian" && lineageDraft ? (
              <View style={{ gap: 9 }}>
                <Field accessibilityLabel="Gotra" value={lineageDraft.gotra ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, gotra: value || null } : current)} placeholder="Gotra" theme={theme} maxLength={120} />
                <Field accessibilityLabel="Pravara" value={lineageDraft.pravara ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, pravara: value || null } : current)} placeholder="Pravara" theme={theme} maxLength={240} />
                <Field accessibilityLabel="Kuldevi" value={lineageDraft.kuldeviName ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, kuldeviName: value || null } : current)} placeholder="Kuldevi name" theme={theme} maxLength={120} />
                <Field accessibilityLabel="Kuldevta" value={lineageDraft.kuldevtaName ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, kuldevtaName: value || null } : current)} placeholder="Kuldevta name" theme={theme} maxLength={120} />
                <Field accessibilityLabel="Ancestral origin" value={lineageDraft.ancestralOrigin ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, ancestralOrigin: value || null } : current)} placeholder="Ancestral village / region" theme={theme} maxLength={160} />
                <Field accessibilityLabel="Kulachara notes" value={lineageDraft.kulacharaNotes ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, kulacharaNotes: value || null } : current)} placeholder="Family customs and observances" theme={theme} maxLength={2000} multiline />
                <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 16 }}>Family lunar calendar reference</Text>
                <Field accessibilityLabel="Calendar reference label" value={calendarLabel} onChangeText={setCalendarLabel} placeholder="Reference place · e.g. Ujjain reference" theme={theme} maxLength={100} />
                <Field accessibilityLabel="Calendar timezone" value={calendarTimezone} onChangeText={setCalendarTimezone} placeholder="IANA timezone · Asia/Kolkata" theme={theme} maxLength={80} />
                <View style={{ flexDirection: "row", gap: 7 }}>
                  <Choice label="Amanta" selected={calendarMonthSystem === "amanta"} onPress={() => setCalendarMonthSystem("amanta")} theme={theme} />
                  <Choice label="Purnimanta" selected={calendarMonthSystem === "purnimanta"} onPress={() => setCalendarMonthSystem("purnimanta")} theme={theme} />
                </View>
                <ActionButton label={working ? "Saving…" : "Save lineage & calendar"} disabled={working} onPress={() => void saveLineage()} theme={theme} isDark={isDark} />
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                <Text style={{ ...TYPE.body, color: theme.text, lineHeight: 20 }}>Gotra: {kul?.lineage.gotra || "Not added"}{kul?.lineage.pravara ? ` · Pravara: ${kul.lineage.pravara}` : ""}</Text>
                {kul?.lineage.gotra || kul?.lineage.pravara ? (
                  <PressableSurface accessibilityLabel="Copy Gotra and Pravara for family sankalpa" onPress={() => void copyLineageForSankalpa()} style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}>
                    <Feather name="copy" size={14} color={theme.brand} />
                    <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold, lineHeight: 16 }}>Copy lineage details for sankalpa</Text>
                  </PressableSurface>
                ) : null}
                <Text style={{ ...TYPE.body, color: theme.text, lineHeight: 20 }}>Kuldevi: {kul?.lineage.kuldeviName || "Not added"}</Text>
                <Text style={{ ...TYPE.body, color: theme.text, lineHeight: 20 }}>Kuldevta: {kul?.lineage.kuldevtaName || "Not added"}</Text>
                <Text style={{ ...TYPE.body, color: theme.text, lineHeight: 20 }}>Ancestral origin: {kul?.lineage.ancestralOrigin || "Not added"}</Text>
                {kul?.lineage.kulacharaNotes ? <Text style={{ ...TYPE.body, color: theme.dim, lineHeight: 20 }}>{kul.lineage.kulacharaNotes}</Text> : null}
                {snapshot.role === "guardian" ? (
                  <ActionButton
                    label="Edit lineage & Gotra"
                    icon="edit-2"
                    secondary
                    onPress={() => beginEditLineage()}
                    theme={theme}
                    isDark={isDark}
                  />
                ) : null}
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
