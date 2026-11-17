// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The hub's "family" section. NOTE: the screen returns the Vansh view before the hub renders whenever activeSection is "family", so this section is not reachable today (since 27b0127, 2026-11-06). It is kept, not deleted, because it holds the only Leave Kutumb, family Yatra and Kuldevi/Kuldevta place-link UI. No behaviour change.

import { Card } from "@/components/ui/Card";
import { SectionHeading, Choice, Field, ActionButton } from "@/components/kul/KulFormParts";
import { Text, View, ActivityIndicator } from "react-native";
import { TYPE, MIN_TOUCH_TARGET, RADII, FONTS, COLORS, themeColor } from "@/lib/constants";
import { VanshGraphCanvas } from "@/components/kul/VanshGraphCanvas";
import { PressableSurface } from "@/components/ui/PressableSurface";
import { getKinshipTier } from "@/lib/kinship";
import Feather from "@expo/vector-icons/Feather";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/kulScreenData";
import {
  type KulSnapshot,
  type KulLineage,
  type KulMonthSystem,
  type KulTirthaSearchResult,
  type KulFamilyMember,
} from "@/lib/kul";
import { useRouter } from "expo-router";
import { type Dispatch, type SetStateAction } from "react";
import { type VanshLayoutResult, type LayoutVanshNode } from "@/lib/vanshLayout";

export interface KulFamilySectionProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  router: ReturnType<typeof useRouter>;
  snapshot: KulSnapshot;
  working: boolean;
  setShowFamilyForm: Dispatch<SetStateAction<boolean>>;
  setEditingFamilyMemberId: Dispatch<SetStateAction<string | null>>;
  vanshViewMode: "list" | "canvas";
  setVanshViewMode: Dispatch<SetStateAction<"list" | "canvas">>;
  selectedFamilyMemberId: string | null;
  setSelectedFamilyMemberId: Dispatch<SetStateAction<string | null>>;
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
  yatraFilter: "wishlist" | "visited" | "all";
  setYatraFilter: Dispatch<SetStateAction<"wishlist" | "visited" | "all">>;
  kul: NonNullable<KulSnapshot["kul"]>;
  familyMemberById: Map<string, KulFamilyMember>;
  familyTreeLayout: VanshLayoutResult;
  selectedFamilyMember: KulFamilyMember | null;
  selectedTreeNode: LayoutVanshNode | null;
  selectedHeritageLabel: string | null;
  beginEditFamilyMember: (member: KulSnapshot["familyMembers"][number]) => void;
  beginEditLineage: () => void;
  saveLineage: () => Promise<void>;
  copyLineageForSankalpa: () => Promise<void>;
  openPlaceInTirtha: (placeId: string) => void;
  removeFamilyRecord: (member: KulSnapshot["familyMembers"][number]) => void;
  addSearchResultToYatra: (place: KulTirthaSearchResult) => Promise<void>;
  setYatraStatus: (placeId: string, status: "wishlist" | "visited") => void;
  removeYatraPlace: (placeId: string, name: string) => void;
  leaveFamilyCircle: () => void;
}

export function KulFamilySection({
  isDark,
  theme,
  router,
  snapshot,
  working,
  setShowFamilyForm,
  setEditingFamilyMemberId,
  vanshViewMode,
  setVanshViewMode,
  selectedFamilyMemberId,
  setSelectedFamilyMemberId,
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
  yatraFilter,
  setYatraFilter,
  kul,
  familyMemberById,
  familyTreeLayout,
  selectedFamilyMember,
  selectedTreeNode,
  selectedHeritageLabel,
  beginEditFamilyMember,
  beginEditLineage,
  saveLineage,
  copyLineageForSankalpa,
  openPlaceInTirtha,
  removeFamilyRecord,
  addSearchResultToYatra,
  setYatraStatus,
  removeYatraPlace,
  leaveFamilyCircle,
}: KulFamilySectionProps) {
  return (
    <>
      {/* Card 1: Kutumb Vansh · Generational Tree */}
      <Card
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 12,
        }}
      >
        <SectionHeading
          title="Kutumb Vansh · Family Roots"
          theme={theme}
          action={
            snapshot.role === "guardian"
              ? "Add person"
              : undefined
          }
          onAction={
            snapshot.role === "guardian"
              ? () => {
                  setEditingFamilyMemberId(null);
                  setShowFamilyForm(true);
                }
              : undefined
          }
        />
        <Text style={{ ...TYPE.body, color: theme.dim }}>
          Visual lineage and generational roots. Preserved privately within your Kutumb circle.
        </Text>

        {snapshot.familyMembers.length ? (
          <View style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: 4,
              }}
            >
              <Text style={{ ...TYPE.caption, color: theme.dim, flex: 1, paddingRight: 8 }}>
                {vanshViewMode === "canvas"
                  ? "Interactive tree · drag to explore · pinch to zoom"
                  : "Family list"}
              </Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Choice
                  label="Tree Canvas"
                  selected={vanshViewMode === "canvas"}
                  onPress={() => setVanshViewMode("canvas")}
                  theme={theme}
                />
                <Choice
                  label="List"
                  selected={vanshViewMode === "list"}
                  onPress={() => setVanshViewMode("list")}
                  theme={theme}
                />
              </View>
            </View>

            {vanshViewMode === "canvas" ? (
              <VanshGraphCanvas
                layout={familyTreeLayout}
                selectedMemberId={selectedFamilyMemberId}
                onSelectMember={(member) =>
                  setSelectedFamilyMemberId((prev) =>
                    prev === member.id ? null : member.id
                  )
                }
                isGuardian={snapshot.role === "guardian"}
              />
            ) : (
              <View style={{ gap: 8 }}>
                {familyTreeLayout.nodes.map((node) => {
                  const member = node.data;
                  const selected = selectedFamilyMemberId === member.id;
                  const parentName = node.resolvedParentId
                    ? familyMemberById.get(node.resolvedParentId)?.name
                    : null;
                  return (
                    <View
                      key={member.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        minHeight: MIN_TOUCH_TARGET,
                        gap: 8,
                        paddingLeft: Math.min(node.generation - 1, 4) * 12,
                        borderTopWidth: 1,
                        borderTopColor: theme.borderSoft,
                      }}
                    >
                      <PressableSurface
                        accessibilityRole="button"
                        accessibilityLabel={`${member.name}, ${member.role || "Family member"}, generation ${node.generation}${parentName ? `, child of ${parentName}` : ""}`}
                        accessibilityState={{ selected }}
                        onPress={() => setSelectedFamilyMemberId((previous) => previous === member.id ? null : member.id)}
                        style={{
                          minHeight: MIN_TOUCH_TARGET,
                          flex: 1,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                          borderRadius: RADII.md,
                          paddingHorizontal: 8,
                          borderWidth: selected ? 1 : 0,
                          borderColor: theme.brand,
                          backgroundColor: selected ? theme.brandSoft : theme.cardSoft,
                        }}
                      >
                        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
                          <Text style={{ fontFamily: FONTS.serifBold, fontSize: 14, color: theme.brand }}>
                            {member.name.trim().charAt(0).toUpperCase() || 'ॐ'}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ ...TYPE.label, color: theme.text }}>
                            {member.name}
                          </Text>
                          <Text style={{ ...TYPE.caption, color: theme.dim }}>
                            {member.role || "Family member"} · {getKinshipTier(node.generation).label} (Generation {node.generation})
                            {member.generation == null ? " · inferred" : ""}
                            {member.generation != null && member.generation !== node.generation ? ` · recorded as ${member.generation}` : ""}
                          </Text>
                        </View>
                        {parentName ? <Feather name="corner-down-right" size={15} color={theme.dim} /> : null}
                      </PressableSurface>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          <EmptyState
            title="Your family story starts here"
            subtitle="Guardians can add the people and relationships your family wants to preserve."
          />
        )}

        {selectedFamilyMember ? (
          <View
            style={{
              borderRadius: RADII.lg,
              borderWidth: 1.5,
              borderColor: theme.brand,
              backgroundColor: theme.card,
              padding: 14,
              gap: 10,
              shadowColor: theme.brand,
              shadowOpacity: isDark ? 0.22 : 0.08,
              shadowRadius: 10,
              elevation: 3,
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
                    <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, color: theme.brand }}>
                      Gen {selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1}
                    </Text>
                  </View>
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
                      <Text style={{ fontFamily: FONTS.serifBold, fontSize: 10, color: theme.brandStrong }}>
                        स्मृति (Pitru)
                      </Text>
                    </View>
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success }} />
                      <Text style={{ ...TYPE.caption, color: theme.dim }}>Living</Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontFamily: FONTS.serifBold, fontSize: 16, color: theme.text, marginTop: 2 }}>
                  {selectedFamilyMember.name}
                </Text>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>
                  {selectedFamilyMember.role || "Family member"} · Generation {selectedTreeNode?.generation ?? selectedFamilyMember.generation ?? 1}
                  {selectedFamilyMember.generation == null ? " (inferred from family links)" : ""}
                  {selectedTreeNode && selectedFamilyMember.generation != null && selectedFamilyMember.generation !== selectedTreeNode.generation ? ` (recorded as ${selectedFamilyMember.generation}; adjusted to keep the parent link downward)` : ""}
                  {selectedFamilyMember.is_alive ? " · Living" : " · Remembered"}
                  {selectedFamilyMember.linked_user_id ? " · On Shoonaya" : ""}
                </Text>
                {selectedHeritageLabel ? (
                  <Text style={{ fontFamily: FONTS.sansMedium, fontSize: 11, color: theme.brand, marginTop: 2 }}>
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
                <Text style={{ fontFamily: FONTS.sansMedium, fontSize: 11, color: theme.brandStrong }}>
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
                  <Text style={{ ...TYPE.caption, fontFamily: FONTS.sansSemiBold, color: theme.brand }}>Edit person</Text>
                </PressableSurface>
                <PressableSurface
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${selectedFamilyMember.name} from family tree`}
                  onPress={() => removeFamilyRecord(selectedFamilyMember)}
                  style={{ minHeight: MIN_TOUCH_TARGET, flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: RADII.md, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 10 }}
                >
                  <Feather name="trash-2" size={15} color={theme.dim} />
                  <Text style={{ ...TYPE.caption, color: theme.dim }}>Remove</Text>
                </PressableSurface>
              </View>
            ) : null}
          </View>
        ) : null}
        {snapshot.familyMembers.length >= 100 ? (
          <Text
            style={{
              ...TYPE.caption,
              color: theme.dim,
              textAlign: "center",
            }}
          >
            Showing up to 100 family records.
          </Text>
        ) : null}
      </Card>

      {/* Card 2: Kul Parampara & Gotra */}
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
                    <Choice label="Kuldevi" selected={lineageDraft.kuldeviPlaceId === place.id} onPress={() => setLineageDraft((current) => current ? { ...current, kuldeviPlaceId: place.id } : current)} theme={theme} />
                    <Choice label="Kuldevta" selected={lineageDraft.kuldevtaPlaceId === place.id} onPress={() => setLineageDraft((current) => current ? { ...current, kuldevtaPlaceId: place.id } : current)} theme={theme} />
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

      {/* Card 3: Family Yatra & Tirthas */}
      <Card
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 12,
        }}
      >
        <SectionHeading title="Family Yatra & Tirthas" theme={theme} />
        <Text style={{ ...TYPE.body, color: theme.dim }}>Build a shared pilgrimage list from the Tirtha catalog and record places your family has visited together.</Text>
        <Field accessibilityLabel="Search Tirtha catalog" value={tirthaQuery} onChangeText={setTirthaQuery} placeholder="Search temples, gurudwaras, viharas…" theme={theme} maxLength={80} />
        <ActionButton label="Browse nearby in Tirtha" icon="map-pin" secondary onPress={() => router.push("/(tabs)/tirtha")} theme={theme} isDark={isDark} />
        {tirthaSearchLoading ? <ActivityIndicator color={theme.brand} /> : null}
        {tirthaQuery.trim().length >= 2 && !tirthaSearchLoading && tirthaSearchResults.length === 0 ? <Text style={{ ...TYPE.caption, color: theme.dim }}>No catalog matches. Browse Tirtha to discover nearby places, then add one from its detail card.</Text> : null}
        {tirthaSearchResults.map((place) => {
          const added = snapshot.tirthaWishes.some((wish) => wish.placeId === place.id);
          return <View key={place.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, borderTopWidth: 1, borderTopColor: theme.borderSoft }}>
            <View style={{ flex: 1 }}>
              <Text style={{ ...TYPE.label, color: theme.text }}>{place.name}</Text>
              <Text style={{ ...TYPE.caption, color: theme.dim }}>{place.tradition}{place.deity ? ` · ${place.deity}` : ""}{place.address ? ` · ${place.address}` : ""}</Text>
            </View>
            {showLineageForm && lineageDraft ? <View style={{ gap: 3 }}>
              <PressableSurface accessibilityLabel={`Link ${place.name} as Kuldevi temple`} onPress={() => setLineageDraft((current) => current ? { ...current, kuldeviPlaceId: place.id, kuldeviName: current.kuldeviName || place.name } : current)} style={{ minHeight: MIN_TOUCH_TARGET, justifyContent: "center" }}><Text style={{ ...TYPE.caption, color: theme.brand }}>Link Kuldevi</Text></PressableSurface>
              <PressableSurface accessibilityLabel={`Link ${place.name} as Kuldevta temple`} onPress={() => setLineageDraft((current) => current ? { ...current, kuldevtaPlaceId: place.id, kuldevtaName: current.kuldevtaName || place.name } : current)} style={{ minHeight: MIN_TOUCH_TARGET, justifyContent: "center" }}><Text style={{ ...TYPE.caption, color: theme.brand }}>Link Kuldevta</Text></PressableSurface>
            </View> : null}
            <PressableSurface accessibilityLabel={added ? `${place.name} is on family Yatra` : `Add ${place.name} to family Yatra`} disabled={added || working} onPress={() => void addSearchResultToYatra(place)} style={{ minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}><Feather name={added ? "check" : "plus-circle"} size={20} color={theme.brand} /></PressableSurface>
          </View>;
        })}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
          <Choice label={`All · ${snapshot.tirthaWishes.length}`} selected={yatraFilter === "all"} onPress={() => setYatraFilter("all")} theme={theme} />
          <Choice label={`Wishlist · ${snapshot.tirthaWishes.filter((wish) => wish.status === "wishlist").length}`} selected={yatraFilter === "wishlist"} onPress={() => setYatraFilter("wishlist")} theme={theme} />
          <Choice label={`Visited · ${snapshot.tirthaWishes.filter((wish) => wish.status === "visited").length}`} selected={yatraFilter === "visited"} onPress={() => setYatraFilter("visited")} theme={theme} />
        </View>
        {snapshot.tirthaWishes.filter((wish) => yatraFilter === "all" || wish.status === yatraFilter).length ? snapshot.tirthaWishes.filter((wish) => yatraFilter === "all" || wish.status === yatraFilter).map((wish) => (
          <Card
            key={wish.id}
            tone="auto"
            style={{
              backgroundColor: theme.cardSoft,
              borderColor: theme.borderSoft,
              padding: 12,
              gap: 8,
              borderRadius: RADII.md,
            }}
          >
            <Text style={{ ...TYPE.label, color: theme.text, fontFamily: FONTS.serifBold }}>{wish.name}</Text>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>{wish.tradition}{wish.deity ? ` · ${wish.deity}` : ""}{wish.status === "visited" && wish.visitedAt ? ` · Visited ${formatDate(wish.visitedAt)}` : " · On family wishlist"}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <PressableSurface accessibilityLabel={`Open ${wish.name} in Tirtha`} onPress={() => openPlaceInTirtha(wish.placeId)} haptic="selection" style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, backgroundColor: theme.brandSoft, borderRadius: 12 }}><Feather name="map-pin" size={13} color={theme.brand} /><Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>Open in Tirtha</Text></PressableSurface>
              <PressableSurface accessibilityLabel={wish.status === "visited" ? `Move ${wish.name} to wishlist` : `Mark ${wish.name} visited`} onPress={() => setYatraStatus(wish.placeId, wish.status === "visited" ? "wishlist" : "visited")} haptic="selection" style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 12 }}><Feather name={wish.status === "visited" ? "rotate-ccw" : "check-circle"} size={13} color={theme.brand} /><Text style={{ ...TYPE.caption, color: theme.text }}>{wish.status === "visited" ? "Wishlist" : "Mark visited"}</Text></PressableSurface>
              <PressableSurface accessibilityLabel={`Remove ${wish.name} from family Yatra`} onPress={() => removeYatraPlace(wish.placeId, wish.name)} style={{ minHeight: MIN_TOUCH_TARGET, width: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}><Feather name="trash-2" size={14} color={theme.dim} /></PressableSurface>
            </View>
          </Card>
        )) : <Text style={{ ...TYPE.body, color: theme.dim }}>Your family Yatra list is empty. Search the catalog or add a temple from Tirtha.</Text>}
      </Card>

      {/* Card 4: Family Access */}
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
    </>
  );
}
