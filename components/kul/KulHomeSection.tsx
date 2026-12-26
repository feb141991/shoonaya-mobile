// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The hub's Home (Sanctuary) section: family, events, tasks; no behaviour change.

import { Card } from "@/components/ui/Card";
import { SectionHeading, Field, Choice, ActionButton } from "@/components/kul/KulFormParts";
import { View, Text } from "react-native";
import { TYPE, MIN_TOUCH_TARGET, RADII, FONTS, themeColor } from "@/lib/constants";
import { personLabel, MASA_NAMES, TITHI_NAMES, EVENT_TYPES, formatDate } from "@/lib/kulScreenData";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { TaskRow } from "@/components/kul/KulRows";
import { KulTithiFromDeathSheet } from "@/components/kul/KulTithiFromDeathSheet";
import { KulPitruDay, type KulPitruDayProps } from "@/components/kul/KulPitruDay";
import { KulOccasionPerson, KulOccasionReminderLink } from "@/components/kul/KulOccasionFields";
import {
  getKulTaskHref,
  type KulSnapshot,
  type KulEventType,
  type KulPaksha,
  type KulMonthSystem,
  type KulEvent,
  type KulFamilyMember,
  type KulTask,
  type KulTithiRule,
  type KulDeathTithiCandidate,
} from "@/lib/kul";
import { type HubSection } from "@/components/kul/kulHubSections";
import { useRouter } from "expo-router";
import { useState, type Dispatch, type SetStateAction } from "react";

// How a saved lunar date was found. The server says which rule it used, so an older row never claims the newer one.
const TITHI_RULE_NOTES: Record<KulTithiRule, string> = {
  afternoon: "Date set by the afternoon (aparahna) tithi rule",
  sunrise: "Date set by the tithi at sunrise",
};

export interface KulHomeSectionProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  router: ReturnType<typeof useRouter>;
  snapshot: KulSnapshot;
  setActiveSection: Dispatch<SetStateAction<HubSection>>;
  working: boolean;
  showEventForm: boolean;
  setShowEventForm: Dispatch<SetStateAction<boolean>>;
  eventTitle: string;
  setEventTitle: Dispatch<SetStateAction<string>>;
  eventDate: string;
  setEventDate: Dispatch<SetStateAction<string>>;
  eventType: KulEventType;
  setEventType: Dispatch<SetStateAction<KulEventType>>;
  eventDescription: string;
  setEventDescription: Dispatch<SetStateAction<string>>;
  eventMember: string;
  setEventMember: Dispatch<SetStateAction<string>>;
  setEventRecurring: Dispatch<SetStateAction<boolean>>;
  eventRecurring: boolean;
  eventDateSystem: "gregorian" | "tithi";
  setEventDateSystem: Dispatch<SetStateAction<"gregorian" | "tithi">>;
  eventMasa: number;
  setEventMasa: Dispatch<SetStateAction<number>>;
  eventPaksha: KulPaksha;
  setEventPaksha: Dispatch<SetStateAction<KulPaksha>>;
  eventTithi: number;
  setEventTithi: Dispatch<SetStateAction<number>>;
  setEventMonthSystem: Dispatch<SetStateAction<KulMonthSystem>>;
  eventMonthSystem: KulMonthSystem;
  eventMasaIsAdhika: boolean;
  setEventMasaIsAdhika: Dispatch<SetStateAction<boolean>>;
  editingEventId: string | null;
  setEditingEventId: Dispatch<SetStateAction<string | null>>;
  currentUserId: string | null;
  kul: NonNullable<KulSnapshot["kul"]>;
  memberNameById: Map<string, string>;
  deceasedFamilyMembers: KulFamilyMember[];
  familyMemberById: Map<string, KulFamilyMember>;
  upcomingEvents: { event: KulEvent; date: string | null; }[];
  pendingTasks: KulTask[];
  handleAddEvent: () => Promise<void>;
  beginEditEvent: (event: KulEvent) => void;
  removeFamilyEvent: (event: KulEvent) => void;
  savePitruDay: KulPitruDayProps["onSave"];
  manageKulMember: (member: KulSnapshot["members"][number]) => void;
}

export function KulHomeSection({
  isDark,
  theme,
  router,
  snapshot,
  setActiveSection,
  working,
  showEventForm,
  setShowEventForm,
  eventTitle,
  setEventTitle,
  eventDate,
  setEventDate,
  eventType,
  setEventType,
  eventDescription,
  setEventDescription,
  eventMember,
  setEventMember,
  setEventRecurring,
  eventRecurring,
  eventDateSystem,
  setEventDateSystem,
  eventMasa,
  setEventMasa,
  eventPaksha,
  setEventPaksha,
  eventTithi,
  setEventTithi,
  setEventMonthSystem,
  eventMonthSystem,
  eventMasaIsAdhika,
  setEventMasaIsAdhika,
  editingEventId,
  setEditingEventId,
  currentUserId,
  kul,
  memberNameById,
  deceasedFamilyMembers,
  familyMemberById,
  upcomingEvents,
  pendingTasks,
  handleAddEvent,
  beginEditEvent,
  removeFamilyEvent,
  savePitruDay,
  manageKulMember,
}: KulHomeSectionProps) {
  // Who opened the tithi helper: another account signing in closes it.
  const [tithiHelperOwner, setTithiHelperOwner] = useState<string | null>(null);
  const applySuggestedTithi = (found: KulDeathTithiCandidate) => {
    setEventDateSystem("tithi");
    setEventRecurring(true);
    setEventMasa(found.masa);
    setEventPaksha(found.paksha);
    setEventTithi(found.tithi);
    setEventMonthSystem(found.monthSystem);
    setEventMasaIsAdhika(found.masaIsAdhika);
    setTithiHelperOwner(null);
  };
  return (
    <>
      <Card
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 12,
        }}
      >
        <SectionHeading
          title="Your family"
          theme={theme}
          action="See family"
          onAction={() => setActiveSection("family")}
        />
        <View style={{ gap: 10 }}>
          {snapshot.members.map((member) => (
            <View
              key={member.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ ...TYPE.label, color: theme.brand }}>
                  {(
                    personLabel(member.profile)
                      .replace(/^@/, "")
                      .slice(0, 1) || "F"
                  ).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.label, color: theme.text }}>
                  {personLabel(member.profile)}
                </Text>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>
                  {member.role === "guardian"
                    ? "Guardian"
                    : "Family member"}
                  {member.profile?.tradition
                    ? ` · ${member.profile.tradition}`
                    : ""}
                </Text>
              </View>
              {snapshot.role === "guardian" && member.userId !== currentUserId ? (
                <PressableSurface accessibilityLabel={`Manage ${personLabel(member.profile)}`} onPress={() => manageKulMember(member)} style={{ minHeight: MIN_TOUCH_TARGET, width: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}>
                  <Feather name="more-horizontal" size={18} color={theme.dim} />
                </PressableSurface>
              ) : null}
            </View>
          ))}
        </View>
      </Card>

      <Card
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 10,
        }}
      >
        <SectionHeading
          title="Family dates"
          theme={theme}
          action={snapshot.role === "guardian" ? showEventForm ? "Close" : editingEventId ? "Edit date" : "Add date" : undefined}
          onAction={
            snapshot.role === "guardian"
              ? () => {
                  // Values left from a closed edit would be saved by "Add date" as a second copy.
                  if (editingEventId) {
                    setEventTitle(""); setEventDescription(""); setEventMember(""); setEventDate("");
                    setEventType("custom"); setEventRecurring(false); setEventDateSystem("gregorian");
                  }
                  setEditingEventId(null);
                  setShowEventForm((value) => !value);
                }
              : undefined
          }
        />
        {showEventForm && snapshot.role === "guardian" ? (
          <View style={{ gap: 10, paddingBottom: 8 }}>
            <Field
              accessibilityLabel="Family event name"
              value={eventTitle}
              onChangeText={setEventTitle}
              placeholder="Date or gathering name"
              theme={theme}
              maxLength={100}
            />
            {eventType === "death_anniversary" ? (
              <>
                <Text style={{ ...TYPE.label, color: theme.text }}>Remembering</Text>
                {deceasedFamilyMembers.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                    {deceasedFamilyMembers.map((member) => (
                      <Choice
                        key={member.id}
                        label={`${member.name}${member.role ? ` · ${member.role}` : ""}`}
                        selected={eventMember === member.id}
                        onPress={() => setEventMember(member.id)}
                        theme={theme}
                      />
                    ))}
                  </View>
                ) : (
                  <Text style={{ ...TYPE.caption, color: theme.dim }}>
                    Add a person in your family tree and mark them as deceased before creating a remembrance date.
                  </Text>
                )}
                <PressableSurface
                  onPress={() => setTithiHelperOwner(currentUserId)}
                  accessibilityLabel="Don't know the tithi? Work it out"
                  style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}
                >
                  <Feather name="help-circle" size={15} color={theme.brand} />
                  <Text style={{ ...TYPE.caption, color: theme.brand, flex: 1 }}>{"Don't know the tithi? Work it out"}</Text>
                  <Feather name="chevron-right" size={15} color={theme.brand} />
                </PressableSurface>
                {currentUserId ? (
                  <KulTithiFromDeathSheet
                    visible={tithiHelperOwner === currentUserId}
                    userId={currentUserId}
                    monthSystem={eventDateSystem === "tithi" ? eventMonthSystem : kul.calendarReference.monthSystem}
                    isDark={isDark}
                    theme={theme}
                    onClose={() => setTithiHelperOwner(null)}
                    onChoose={applySuggestedTithi}
                  />
                ) : null}
                <PressableSurface
                  onPress={() => router.push("/festival/pitru-paksha")}
                  accessibilityLabel="Read Hindu Pitru Paksha remembrance guidance"
                  style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}
                >
                  <Feather name="book-open" size={15} color={theme.brand} />
                  <Text numberOfLines={1} style={{ ...TYPE.caption, color: theme.brand, flex: 1 }}>
                    Hindu Pitru Paksha remembrance guidance
                  </Text>
                  <Feather name="chevron-right" size={15} color={theme.brand} />
                </PressableSurface>
              </>
            ) : null}
            {eventType === "birthday" || eventType === "anniversary" ? (
              <KulOccasionPerson people={familyMemberById.values()} selectedId={eventMember} onSelect={setEventMember} theme={theme} />
            ) : null}
            <Text style={{ ...TYPE.caption, color: theme.dim }}>Calendar type</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
              <Choice label="Civil date" selected={eventDateSystem === "gregorian"} onPress={() => setEventDateSystem("gregorian")} theme={theme} />
              <Choice label="Lunar tithi" selected={eventDateSystem === "tithi"} onPress={() => { setEventDateSystem("tithi"); setEventRecurring(true); setEventMonthSystem(kul.calendarReference.monthSystem); }} theme={theme} />
            </View>
            {eventDateSystem === "gregorian" ? (
              <DatePickerField
                value={eventDate}
                onChangeDate={setEventDate}
                placeholder="Select event date (YYYY-MM-DD)"
                modalTitle="Select Family Event Date"
              />
            ) : (
              <View style={{ gap: 8, borderRadius: 15, backgroundColor: theme.cardSoft, padding: 12 }}>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>
                  {eventType === "death_anniversary"
                    ? "Enter the lunar month and tithi of the passing. Kutumb works out the civil date for this family calendar and shows which rule it used. It does not calculate a Shraddha muhurta, and the Pitru Paksha shraddha is a separate observance."
                    : "Kutumb works out the next date from your family calendar reference. Confirm ritual timing with your tradition."}
                </Text>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>Lunar month</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {MASA_NAMES.map((name, index) => <Choice key={name} label={name} selected={eventMasa === index + 1} onPress={() => setEventMasa(index + 1)} theme={theme} />)}
                </View>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>Paksha</Text>
                <View style={{ flexDirection: "row", gap: 7 }}>
                  <Choice label="Shukla" selected={eventPaksha === "shukla"} onPress={() => setEventPaksha("shukla")} theme={theme} />
                  <Choice label="Krishna" selected={eventPaksha === "krishna"} onPress={() => setEventPaksha("krishna")} theme={theme} />
                </View>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>Tithi</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {TITHI_NAMES.map((name, index) => <Choice key={`${eventPaksha}-${index}`} label={index === 14 ? eventPaksha === "shukla" ? "Purnima · 15" : "Amavasya · 15" : `${name} · ${index + 1}`} selected={eventTithi === index + 1} onPress={() => setEventTithi(index + 1)} theme={theme} />)}
                </View>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>Month convention</Text>
                <View style={{ flexDirection: "row", gap: 7 }}>
                  <Choice label="Amanta" selected={eventMonthSystem === "amanta"} onPress={() => setEventMonthSystem("amanta")} theme={theme} />
                  <Choice label="Purnimanta" selected={eventMonthSystem === "purnimanta"} onPress={() => setEventMonthSystem("purnimanta")} theme={theme} />
                </View>
                <View style={{ flexDirection: "row", gap: 7 }}>
                  <Choice label="Regular month" selected={!eventMasaIsAdhika} onPress={() => setEventMasaIsAdhika(false)} theme={theme} />
                  <Choice label="Adhika month" selected={eventMasaIsAdhika} onPress={() => setEventMasaIsAdhika(true)} theme={theme} />
                </View>
              </View>
            )}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 7,
              }}
            >
              {EVENT_TYPES.map((item) => (
                <Choice
                  key={item.id}
                  label={item.label}
                  selected={eventType === item.id}
                  onPress={() => {
                    if (item.id === eventType) return;
                    setEventType(item.id);
                    // A person chosen for one kind of date is not carried to another.
                    setEventMember("");
                    // These come round every year; "One time" can still be chosen below.
                    if (item.id === "death_anniversary" || item.id === "birthday" || item.id === "anniversary") setEventRecurring(true);
                  }}
                  theme={theme}
                />
              ))}
            </View>
            <Field
              accessibilityLabel="Family event description"
              value={eventDescription}
              onChangeText={setEventDescription}
              placeholder="Optional note"
              theme={theme}
              maxLength={500}
            />
            {eventDateSystem === "gregorian" && eventType !== "death_anniversary" ? <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 7,
              }}
            >
              <Choice
                label="One time"
                selected={!eventRecurring}
                onPress={() => setEventRecurring(false)}
                theme={theme}
              />
              <Choice
                label="Repeats yearly"
                selected={eventRecurring}
                onPress={() => setEventRecurring(true)}
                theme={theme}
              />
            </View> : eventDateSystem === "tithi" ? <Text style={{ ...TYPE.caption, color: theme.brand }}>Lunar tithi dates repeat yearly and are resolved for this family’s timezone and location.</Text> : <Text style={{ ...TYPE.caption, color: theme.brand }}>Family remembrance dates repeat yearly.</Text>}
            <ActionButton
              label={working ? "Saving…" : editingEventId ? "Update family date" : "Save family date"}
              disabled={working}
              onPress={() => void handleAddEvent()}
              theme={theme}
              isDark={isDark}
            />
          </View>
        ) : null}
        {upcomingEvents.length ? (
          upcomingEvents.map(({ event, date }) => (
            <View
              key={event.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 7,
                borderTopWidth: 1,
                borderTopColor: theme.borderSoft,
              }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather
                  name={
                    event.event_type === "satsang"
                      ? "users"
                      : "calendar"
                  }
                  size={18}
                  color={theme.brand}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.label, color: theme.text }}>
                  {event.title}
                </Text>
                <Text style={{ ...TYPE.caption, color: theme.dim }}>
                  {date ? formatDate(date) : "Date could not be resolved from the current family calendar reference"}
                  {event.date_system === "tithi" && event.tithi_label ? ` · ${event.tithi_label}` : event.recurring ? " · yearly" : ""}
                  {event.event_type === "death_anniversary" && event.member_id && familyMemberById.has(event.member_id)
                    ? ` · ${familyMemberById.get(event.member_id)?.name}`
                    : ""}
                  {event.calculation_location ? ` · ${event.calculation_location}` : ""}
                </Text>
                {date && event.date_system === "tithi" ? (
                  <Text style={{ ...TYPE.caption, color: theme.dim }}>
                    {TITHI_RULE_NOTES[event.tithi_resolution]}
                  </Text>
                ) : null}
                <KulPitruDay event={event} canChange={snapshot.role === "guardian"} theme={theme} isDark={isDark} onSave={savePitruDay} />
              </View>
              {snapshot.role === "guardian" ? <View style={{ flexDirection: "row", gap: 4 }}>
                <PressableSurface accessibilityLabel={`Edit ${event.title}`} onPress={() => beginEditEvent(event)} style={{ minHeight: MIN_TOUCH_TARGET, width: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}><Feather name="edit-2" size={15} color={theme.dim} /></PressableSurface>
                <PressableSurface accessibilityLabel={`Delete ${event.title}`} onPress={() => removeFamilyEvent(event)} style={{ minHeight: MIN_TOUCH_TARGET, width: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}><Feather name="trash-2" size={15} color={theme.dim} /></PressableSurface>
              </View> : null}
            </View>
          ))
        ) : (
          <Text style={{ ...TYPE.body, color: theme.dim }}>
            No family dates coming up yet.
          </Text>
        )}
        <KulOccasionReminderLink onPress={() => router.push("/settings/notifications")} theme={theme} />
        <Text style={{ ...TYPE.caption, color: theme.dim }}>
          Family dates stay private to this Kutumb. A tithi date follows
          the selected family calendar; confirm ritual timing with
          your family tradition.
        </Text>
      </Card>

      <PressableSurface
        onPress={() => router.push("/kul/sanskara" as any)}
        haptic="selection"
        accessibilityLabel="Open Sacred Milestones Sanskāra Tree"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          borderWidth: 1,
          borderRadius: 24,
          padding: 16,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: theme.brandSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="git-branch" size={17} color={theme.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...TYPE.label, color: theme.text }}>
                Sacred Milestones · Sanskāra
              </Text>
              <Text style={{ ...TYPE.caption, color: theme.dim }} numberOfLines={1}>
                Life timeline, child rites & family sharing
              </Text>
            </View>
          </View>
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: RADII.pill,
              backgroundColor: theme.brandSoft,
              minHeight: MIN_TOUCH_TARGET,
              justifyContent: "center",
              alignItems: "center",
              flexDirection: "row",
              gap: 4,
            }}
          >
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 12, color: theme.brand }}>
              Open Tree
            </Text>
            <Feather name="arrow-right" size={12} color={theme.brand} />
          </View>
        </View>
      </PressableSurface>

      <Card
        tone="auto"
        style={{
          backgroundColor: theme.card,
          borderColor: theme.border,
          gap: 10,
        }}
      >
        <SectionHeading
          title="Practice together"
          theme={theme}
          action="View tasks"
          onAction={() => setActiveSection("practice")}
        />
        {pendingTasks.slice(0, 3).length ? (
          pendingTasks
            .slice(0, 3)
            .map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                assignee={
                  memberNameById.get(task.assigned_to) ??
                  "Family member"
                }
                theme={theme}
                onOpen={() =>
                  router.push(getKulTaskHref(task.task_type))
                }
              />
            ))
        ) : (
          <Text style={{ ...TYPE.body, color: theme.dim }}>
            No open family tasks. A guardian can add a gentle practice
            intention.
          </Text>
        )}
      </Card>
    </>
  );
}
