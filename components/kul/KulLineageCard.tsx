// Split out of KulFamilySection (file-size split, AGENTS.md section 32, 2026-11-17). That section was unreachable since 27b0127 (2026-11-06); this card is mounted again in the Kutumb hub's Home section. The JSX is the original, unchanged.

import { Card } from "@/components/ui/Card";
import { SectionHeading, Choice, Field, ActionButton } from "@/components/kul/KulFormParts";
import { Text, View, ActivityIndicator } from "react-native";
import { TYPE, MIN_TOUCH_TARGET, FONTS, themeColor } from "@/lib/constants";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { type KulSnapshot, type KulLineage, type KulMonthSystem, type KulTirthaSearchResult } from "@/lib/kul";
import { type Dispatch, type SetStateAction } from "react";

export interface KulLineageCardProps {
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
  calendarLatitude: string;
  setCalendarLatitude: Dispatch<SetStateAction<string>>;
  calendarLongitude: string;
  setCalendarLongitude: Dispatch<SetStateAction<string>>;
  tirthaQuery: string;
  setTirthaQuery: Dispatch<SetStateAction<string>>;
  tirthaSearchResults: KulTirthaSearchResult[];
  tirthaSearchLoading: boolean;
  kul: NonNullable<KulSnapshot["kul"]>;
  beginEditLineage: () => void;
  saveLineage: () => Promise<void>;
  copyLineageForSankalpa: () => Promise<void>;
  openPlaceInTirtha: (placeId: string) => void;
}

export function KulLineageCard({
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
  calendarLatitude,
  setCalendarLatitude,
  calendarLongitude,
  setCalendarLongitude,
  tirthaQuery,
  setTirthaQuery,
  tirthaSearchResults,
  tirthaSearchLoading,
  kul,
  beginEditLineage,
  saveLineage,
  copyLineageForSankalpa,
  openPlaceInTirtha,
}: KulLineageCardProps) {
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.border,
        gap: 12,
      }}
    >
      <SectionHeading
        title="Kul Parampara & Gotra"
        theme={theme}
        action={snapshot.role === "guardian" ? showLineageForm ? "Close" : "Edit lineage" : undefined}
        onAction={snapshot.role === "guardian" ? () => showLineageForm ? setShowLineageForm(false) : beginEditLineage() : undefined}
      />
      <Text style={{ ...TYPE.caption, color: theme.dim }}>Private family archive · shared only with Kutumb members</Text>
      {showLineageForm && lineageDraft ? (
        <View style={{ gap: 9 }}>
          <Field accessibilityLabel="Gotra" value={lineageDraft.gotra ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, gotra: value || null } : current)} placeholder="Gotra" theme={theme} maxLength={120} />
          <Field accessibilityLabel="Pravara" value={lineageDraft.pravara ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, pravara: value || null } : current)} placeholder="Pravara" theme={theme} maxLength={240} />
          <Field accessibilityLabel="Kuldevi" value={lineageDraft.kuldeviName ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, kuldeviName: value || null } : current)} placeholder="Kuldevi name" theme={theme} maxLength={120} />
          <Field accessibilityLabel="Kuldevta" value={lineageDraft.kuldevtaName ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, kuldevtaName: value || null } : current)} placeholder="Kuldevta name" theme={theme} maxLength={120} />
          <Field accessibilityLabel="Ancestral origin" value={lineageDraft.ancestralOrigin ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, ancestralOrigin: value || null } : current)} placeholder="Ancestral village / region" theme={theme} maxLength={160} />
          <Field accessibilityLabel="Kulachara notes" value={lineageDraft.kulacharaNotes ?? ""} onChangeText={(value) => setLineageDraft((current) => current ? { ...current, kulacharaNotes: value || null } : current)} placeholder="Family customs and observances" theme={theme} maxLength={2000} multiline />
          {tirthaSearchResults.length ? (
            <View style={{ gap: 6 }}>
              <Text style={{ ...TYPE.caption, color: theme.dim }}>Link a Tirtha place</Text>
              {tirthaSearchResults.slice(0, 8).map((place) => (
                <View key={`lineage-${place.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ ...TYPE.caption, color: theme.text, flex: 1 }} numberOfLines={1}>{place.name}</Text>
                  <Choice label="Kuldevi" accessibilityLabel={`Use ${place.name} as Kuldevi`} selected={lineageDraft.kuldeviPlaceId === place.id} onPress={() => setLineageDraft((current) => current ? { ...current, kuldeviPlaceId: place.id } : current)} theme={theme} />
                  <Choice label="Kuldevta" accessibilityLabel={`Use ${place.name} as Kuldevta`} selected={lineageDraft.kuldevtaPlaceId === place.id} onPress={() => setLineageDraft((current) => current ? { ...current, kuldevtaPlaceId: place.id } : current)} theme={theme} />
                </View>
              ))}
            </View>
          ) : null}
          <Text style={{ ...TYPE.caption, color: theme.dim }}>Family lunar calendar reference</Text>
          <Field accessibilityLabel="Calendar reference label" value={calendarLabel} onChangeText={setCalendarLabel} placeholder="Reference place · e.g. Ujjain reference" theme={theme} maxLength={100} />
          <Field accessibilityLabel="Calendar timezone" value={calendarTimezone} onChangeText={setCalendarTimezone} placeholder="IANA timezone · Asia/Kolkata" theme={theme} maxLength={80} />
          <Field accessibilityLabel="Calendar latitude" value={calendarLatitude} onChangeText={setCalendarLatitude} placeholder="Latitude" theme={theme} maxLength={20} />
          <Field accessibilityLabel="Calendar longitude" value={calendarLongitude} onChangeText={setCalendarLongitude} placeholder="Longitude" theme={theme} maxLength={20} />
          <View style={{ flexDirection: "row", gap: 7 }}>
            <Choice label="Amanta" selected={calendarMonthSystem === "amanta"} onPress={() => setCalendarMonthSystem("amanta")} theme={theme} />
            <Choice label="Purnimanta" selected={calendarMonthSystem === "purnimanta"} onPress={() => setCalendarMonthSystem("purnimanta")} theme={theme} />
          </View>
          <ActionButton label={working ? "Saving…" : "Save lineage & calendar"} disabled={working} onPress={() => void saveLineage()} theme={theme} isDark={isDark} />
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={{ ...TYPE.body, color: theme.text }}>Gotra: {kul?.lineage.gotra || "Not added"}{kul?.lineage.pravara ? ` · Pravara: ${kul.lineage.pravara}` : ""}</Text>
          {kul?.lineage.gotra || kul?.lineage.pravara ? (
            <PressableSurface accessibilityLabel="Copy Gotra and Pravara for family sankalpa" onPress={() => void copyLineageForSankalpa()} style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}>
              <Feather name="copy" size={14} color={theme.brand} />
              <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>Copy lineage details for sankalpa</Text>
            </PressableSurface>
          ) : null}
          <Text style={{ ...TYPE.body, color: theme.text }}>Kuldevi: {kul?.lineage.kuldeviName || "Not added"}</Text>
          {kul?.lineage.kuldeviPlaceId ? (
            <PressableSurface onPress={() => openPlaceInTirtha(kul.lineage.kuldeviPlaceId!)} style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}>
              <Feather name="map-pin" size={15} color={theme.brand} />
              <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>View Kuldevi temple in Tirtha</Text>
            </PressableSurface>
          ) : null}
          <Text style={{ ...TYPE.body, color: theme.text }}>Kuldevta: {kul?.lineage.kuldevtaName || "Not added"}</Text>
          {kul?.lineage.kuldevtaPlaceId ? (
            <PressableSurface onPress={() => openPlaceInTirtha(kul.lineage.kuldevtaPlaceId!)} style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}>
              <Feather name="map-pin" size={15} color={theme.brand} />
              <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>View Kuldevta temple in Tirtha</Text>
            </PressableSurface>
          ) : null}
          <Text style={{ ...TYPE.body, color: theme.text }}>Ancestral origin: {kul?.lineage.ancestralOrigin || "Not added"}</Text>
          {kul?.lineage.kulacharaNotes ? <Text style={{ ...TYPE.body, color: theme.dim }}>{kul.lineage.kulacharaNotes}</Text> : null}
          <Text style={{ ...TYPE.caption, color: theme.dim }}>Lunar dates use {kul?.calendarReference.label}, {kul?.calendarReference.timezone}, {kul?.calendarReference.monthSystem}. Resolve ceremonial timing with your family tradition.</Text>
        </View>
      )}
      <Field accessibilityLabel="Search sacred Tirtha places" value={tirthaQuery} onChangeText={setTirthaQuery} placeholder="Search Tirtha catalog to link a temple" theme={theme} maxLength={80} />
      {tirthaSearchLoading ? <ActivityIndicator color={theme.brand} /> : null}
    </Card>
  );
}
