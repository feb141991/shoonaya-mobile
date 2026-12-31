// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The full-screen Kutumb Vansh (family tree) view; no behaviour change.

import {
  formatVanshHeritageLabel,
  type VanshLayoutResult,
  type LayoutVanshNode,
} from "@/lib/vanshLayout";
import { Screen } from "@/components/ui/Screen";
import { PressableSurface } from "@/components/ui/PressableSurface";
import { RADII, COLORS, FONTS, MIN_TOUCH_TARGET, TYPE, themeColor } from "@/lib/constants";
import Feather from "@expo/vector-icons/Feather";
import { useState } from "react";
import { Text, View, ScrollView } from "react-native";
import { Choice } from "@/components/kul/KulFormParts";
import { VanshGraphCanvas } from "@/components/kul/VanshGraphCanvas";
import { EmptyState } from "@/components/ui/EmptyState";
import { KulFloatingMemberCard } from "@/components/kul/KulFloatingMemberCard";
import { NAV_BAR_CLEARANCE } from "@/lib/nav-bar";
import { getKinshipTier } from "@/lib/kinship";
import { type KinshipTipRequest } from "@/lib/vanshKinshipTip";
import { KulInlineMemberCard } from "@/components/kul/KulInlineMemberCard";
import {
  VanshAddPersonModal,
  type VanshAddPersonModalProps,
} from "@/components/kul/VanshAddPersonModal";
import { KulLineageModal } from "@/components/kul/KulLineageModal";
import {
  type KulSnapshot,
  type KulLineage,
  type KulMonthSystem,
  type KulFamilyMember,
} from "@/lib/kul";
import { type HubSection } from "@/components/kul/kulHubSections";
import { type Dispatch, type SetStateAction } from "react";

export interface KulVanshViewProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  snapshot: KulSnapshot;
  setActiveSection: Dispatch<SetStateAction<HubSection>>;
  working: boolean;
  setShowFamilyForm: Dispatch<SetStateAction<boolean>>;
  showFamilyForm: boolean;
  setEditingFamilyMemberId: Dispatch<SetStateAction<string | null>>;
  editingFamilyMemberId: string | null;
  vanshViewMode: "canvas" | "list";
  setVanshViewMode: Dispatch<SetStateAction<"canvas" | "list">>;
  selectedFamilyMemberId: string | null;
  setSelectedFamilyMemberId: Dispatch<SetStateAction<string | null>>;
  setShowLineageForm: Dispatch<SetStateAction<boolean>>;
  showLineageForm: boolean;
  lineageDraft: KulLineage | null;
  setLineageDraft: Dispatch<SetStateAction<KulLineage | null>>;
  calendarLabel: string;
  setCalendarLabel: Dispatch<SetStateAction<string>>;
  calendarTimezone: string;
  setCalendarTimezone: Dispatch<SetStateAction<string>>;
  calendarMonthSystem: KulMonthSystem;
  setCalendarMonthSystem: Dispatch<SetStateAction<KulMonthSystem>>;
  kul: NonNullable<KulSnapshot["kul"]>;
  familyMemberById: Map<string, KulFamilyMember>;
  familyTreeLayout: VanshLayoutResult;
  selectedFamilyMember: KulFamilyMember | null;
  selectedTreeNode: LayoutVanshNode | null;
  handleSaveFamilyMemberFromModal: VanshAddPersonModalProps["onSave"];
  beginEditFamilyMember: (member: KulSnapshot["familyMembers"][number]) => void;
  beginEditLineage: () => void;
  saveLineage: () => Promise<void>;
  copyLineageForSankalpa: () => Promise<void>;
  removeFamilyRecord: (member: KulSnapshot["familyMembers"][number]) => void;
}

export function KulVanshView({
  isDark,
  theme,
  snapshot,
  setActiveSection,
  working,
  setShowFamilyForm,
  showFamilyForm,
  setEditingFamilyMemberId,
  editingFamilyMemberId,
  vanshViewMode,
  setVanshViewMode,
  selectedFamilyMemberId,
  setSelectedFamilyMemberId,
  setShowLineageForm,
  showLineageForm,
  lineageDraft,
  setLineageDraft,
  calendarLabel,
  setCalendarLabel,
  calendarTimezone,
  setCalendarTimezone,
  calendarMonthSystem,
  setCalendarMonthSystem,
  kul,
  familyMemberById,
  familyTreeLayout,
  selectedFamilyMember,
  selectedTreeNode,
  handleSaveFamilyMemberFromModal,
  beginEditFamilyMember,
  beginEditLineage,
  saveLineage,
  copyLineageForSankalpa,
  removeFamilyRecord,
}: KulVanshViewProps) {
  const selectedHeritageLabel = formatVanshHeritageLabel(kul?.lineage);
  // The generation tip open on the canvas. Opened from the member card and the bottom inspector, closed by a tap
  // elsewhere, by choosing another member, or by leaving the canvas (so it cannot come back with the canvas).
  const [kinshipTip, setKinshipTip] = useState<KinshipTipRequest | null>(null);
  return (
    <Screen
      header={{
        title: "Kutumb Vansh",
        onBack: () => setActiveSection("home"),
        rightElement: snapshot.role === "guardian" ? (
          <PressableSurface
            accessibilityRole="button"
            accessibilityLabel="Add person to family tree"
            onPress={() => {
              setEditingFamilyMemberId(null);
              setShowFamilyForm(true);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: theme.brand,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: RADII.pill,
              minHeight: 36,
            }}
          >
            <Feather name="plus" size={14} color={COLORS.ink} />
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 12, color: COLORS.ink, lineHeight: 16 }}>
              Add person
            </Text>
          </PressableSurface>
        ) : undefined,
      }}
      style={{ flex: 1, paddingHorizontal: 0, backgroundColor: theme.bg }}
    >
      {/* Subheader bar: member count & view mode selector */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: theme.borderSoft,
          backgroundColor: theme.cardSoft,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: FONTS.sansMedium,
              fontSize: 12,
              color: theme.dim,
              lineHeight: 16,
            }}
            numberOfLines={1}
          >
            {snapshot.familyMembers.length} {snapshot.familyMembers.length === 1 ? "member" : "members"} · Kutumb Lineage Sanctuary
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Choice
            label="Tree Canvas"
            selected={vanshViewMode === "canvas"}
            onPress={() => setVanshViewMode("canvas")}
            theme={theme}
          />
          <Choice
            label="List"
            selected={vanshViewMode === "list"}
            onPress={() => {
              setKinshipTip(null);
              setVanshViewMode("list");
            }}
            theme={theme}
          />
          <PressableSurface
            accessibilityRole="button"
            accessibilityLabel="View Kul Parampara and Gotra details"
            onPress={() => {
              if (snapshot.role === "guardian" && !lineageDraft) {
                beginEditLineage();
              }
              setShowLineageForm((v) => !v);
            }}
            style={{
              height: 32,
              paddingHorizontal: 10,
              borderRadius: RADII.pill,
              borderWidth: 1,
              borderColor: showLineageForm ? theme.brand : theme.border,
              backgroundColor: showLineageForm ? theme.brandSoft : theme.card,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Feather name="shield" size={12} color={showLineageForm ? theme.brand : theme.dim} />
            <Text
              style={{
                fontFamily: FONTS.sansMedium,
                fontSize: 11,
                color: showLineageForm ? theme.brand : theme.text,
                lineHeight: 14,
              }}
            >
              Gotra
            </Text>
          </PressableSurface>
        </View>
      </View>

      {vanshViewMode === "canvas" ? (
        <View style={{ flex: 1, position: "relative", backgroundColor: theme.bg }}>
          {snapshot.familyMembers.length ? (
            <VanshGraphCanvas
              layout={familyTreeLayout}
              selectedMemberId={selectedFamilyMemberId}
              onSelectMember={(member) => {
                setKinshipTip(null);
                setSelectedFamilyMemberId((prev) =>
                  prev === member.id ? null : member.id
                );
              }}
              kinshipTip={kinshipTip}
              onKinshipTipChange={setKinshipTip}
              isGuardian={snapshot.role === "guardian"}
              style={{ flex: 1, borderRadius: 0, marginVertical: 0 }}
            />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
              <EmptyState
                title="Your family story starts here"
                subtitle="Guardians can add the people and relationships your family wants to preserve."
              />
            </View>
          )}

          {/* Floating Selected Member Inspection Card */}
          {selectedFamilyMember ? (
            <KulFloatingMemberCard
              isDark={isDark}
              theme={theme}
              snapshot={snapshot}
              setSelectedFamilyMemberId={setSelectedFamilyMemberId}
              selectedFamilyMember={selectedFamilyMember}
              selectedTreeNode={selectedTreeNode}
              beginEditFamilyMember={beginEditFamilyMember}
              removeFamilyRecord={removeFamilyRecord}
              selectedHeritageLabel={selectedHeritageLabel}
              onShowKinshipTip={setKinshipTip}
            />
          ) : null}
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: NAV_BAR_CLEARANCE + 100,
            gap: 10,
          }}
          showsVerticalScrollIndicator={false}
        >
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
                    <Text style={{ fontFamily: FONTS.serifBold, fontSize: 14, color: theme.brand, lineHeight: 18 }}>
                      {member.name.trim().charAt(0).toUpperCase() || 'ॐ'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...TYPE.label, color: theme.text, lineHeight: 18 }}>
                      {member.name}
                    </Text>
                    <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 16 }}>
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

          {selectedFamilyMember ? (
            <KulInlineMemberCard
              isDark={isDark}
              theme={theme}
              snapshot={snapshot}
              setSelectedFamilyMemberId={setSelectedFamilyMemberId}
              selectedFamilyMember={selectedFamilyMember}
              selectedTreeNode={selectedTreeNode}
              beginEditFamilyMember={beginEditFamilyMember}
              removeFamilyRecord={removeFamilyRecord}
              selectedHeritageLabel={selectedHeritageLabel}
            />
          ) : null}
        </ScrollView>
      )}

      {/* Pop Card Modal: Add or Edit Family Member */}
      {showFamilyForm && snapshot.role === "guardian" ? (
        <VanshAddPersonModal
          visible={showFamilyForm}
          onClose={() => {
            setShowFamilyForm(false);
            setEditingFamilyMemberId(null);
          }}
          onSave={handleSaveFamilyMemberFromModal}
          editingMember={
            editingFamilyMemberId
              ? snapshot.familyMembers.find((m) => m.id === editingFamilyMemberId) ?? null
              : null
          }
          existingMembers={snapshot.familyMembers}
          events={snapshot.events}
          isDark={isDark}
        />
      ) : null}

      {/* Modal: Gotra & Parampara */}
      {showLineageForm ? (
        <KulLineageModal
          isDark={isDark}
          theme={theme}
          snapshot={snapshot}
          working={working}
          showLineageForm={showLineageForm}
          setShowLineageForm={setShowLineageForm}
          lineageDraft={lineageDraft}
          setLineageDraft={setLineageDraft}
          calendarLabel={calendarLabel}
          setCalendarLabel={setCalendarLabel}
          calendarTimezone={calendarTimezone}
          setCalendarTimezone={setCalendarTimezone}
          calendarMonthSystem={calendarMonthSystem}
          setCalendarMonthSystem={setCalendarMonthSystem}
          kul={kul}
          beginEditLineage={beginEditLineage}
          saveLineage={saveLineage}
          copyLineageForSankalpa={copyLineageForSankalpa}
        />
      ) : null}
    </Screen>
  );
}
