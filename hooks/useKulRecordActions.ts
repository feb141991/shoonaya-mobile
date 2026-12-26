// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The Kutumb screen's family-record, event edit/remove, lineage, Yatra, leave and member-management handlers. State stays in the screen and arrives as parameters; no behaviour change.

import { Alert } from "react-native";
import {
  updateKulFamilyMember,
  addKulFamilyMember,
  saveKulEvent,
  type KulSnapshot,
  type KulEvent,
  updateKulLineage,
  type KulCalendarReference,
  deleteKulFamilyMember,
  deleteKulEvent,
  saveKulPitruDay,
  type KulTirthaSearchResult,
  addExistingKulTirthaWish,
  updateKulTirthaWish,
  deleteKulTirthaWish,
  leaveOrRemoveKulMember,
  transferKulGuardian,
  type KulEventType,
  type KulPaksha,
  type KulMonthSystem,
  type KulLineage,
} from "@/lib/kul";
import { planTreeDateWrites, type TreeDateKind } from "@/lib/kulTreeDates";
import { describeFailure } from "@/lib/user-facing-error";
import * as Clipboard from "expo-clipboard";
import { personLabel } from "@/lib/kulScreenData";
import { useRouter } from "expo-router";
import { type Dispatch, type SetStateAction } from "react";

export interface UseKulRecordActionsProps {
  router: ReturnType<typeof useRouter>;
  snapshot: KulSnapshot | null;
  setShowEventForm: Dispatch<SetStateAction<boolean>>;
  setEventTitle: Dispatch<SetStateAction<string>>;
  setEventDate: Dispatch<SetStateAction<string>>;
  setEventType: Dispatch<SetStateAction<KulEventType>>;
  setEventDescription: Dispatch<SetStateAction<string>>;
  setEventMember: Dispatch<SetStateAction<string>>;
  setEventRecurring: Dispatch<SetStateAction<boolean>>;
  setEventDateSystem: Dispatch<SetStateAction<"gregorian" | "tithi">>;
  setEventMasa: Dispatch<SetStateAction<number>>;
  setEventPaksha: Dispatch<SetStateAction<KulPaksha>>;
  setEventTithi: Dispatch<SetStateAction<number>>;
  setEventMonthSystem: Dispatch<SetStateAction<KulMonthSystem>>;
  setEventMasaIsAdhika: Dispatch<SetStateAction<boolean>>;
  setEditingEventId: Dispatch<SetStateAction<string | null>>;
  setShowFamilyForm: Dispatch<SetStateAction<boolean>>;
  editingFamilyMemberId: string | null;
  setEditingFamilyMemberId: Dispatch<SetStateAction<string | null>>;
  setSelectedFamilyMemberId: Dispatch<SetStateAction<string | null>>;
  setShowLineageForm: Dispatch<SetStateAction<boolean>>;
  setLineageDraft: Dispatch<SetStateAction<KulLineage | null>>;
  lineageDraft: KulLineage | null;
  setCalendarLabel: Dispatch<SetStateAction<string>>;
  calendarLabel: string;
  setCalendarTimezone: Dispatch<SetStateAction<string>>;
  calendarTimezone: string;
  setCalendarMonthSystem: Dispatch<SetStateAction<KulMonthSystem>>;
  calendarMonthSystem: KulMonthSystem;
  setCalendarLatitude: Dispatch<SetStateAction<string>>;
  calendarLatitude: string;
  setCalendarLongitude: Dispatch<SetStateAction<string>>;
  calendarLongitude: string;
  setTirthaQuery: Dispatch<SetStateAction<string>>;
  currentUserId: string | null;
  kul: KulSnapshot["kul"];
  patchSnapshot: (update: (current: KulSnapshot) => KulSnapshot) => void;
  runMutation: <T>(operation: (userId: string) => Promise<T>, options?: { apply?: (result: T) => void; reload?: boolean; successMessage?: string; }) => Promise<boolean>;
}

export function useKulRecordActions({
  router,
  snapshot,
  setShowEventForm,
  setEventTitle,
  setEventDate,
  setEventType,
  setEventDescription,
  setEventMember,
  setEventRecurring,
  setEventDateSystem,
  setEventMasa,
  setEventPaksha,
  setEventTithi,
  setEventMonthSystem,
  setEventMasaIsAdhika,
  setEditingEventId,
  setShowFamilyForm,
  editingFamilyMemberId,
  setEditingFamilyMemberId,
  setSelectedFamilyMemberId,
  setShowLineageForm,
  setLineageDraft,
  lineageDraft,
  setCalendarLabel,
  calendarLabel,
  setCalendarTimezone,
  calendarTimezone,
  setCalendarMonthSystem,
  calendarMonthSystem,
  setCalendarLatitude,
  calendarLatitude,
  setCalendarLongitude,
  calendarLongitude,
  setTirthaQuery,
  currentUserId,
  kul,
  patchSnapshot,
  runMutation,
}: UseKulRecordActionsProps) {
  const handleSaveFamilyMemberFromModal = async (data: {
    name: string;
    relationship: string;
    generation: number;
    parentId?: string | null;
    spouseId?: string | null;
    isAlive: boolean;
    dateOfBirth?: string | null;
    anniversaryDate?: string | null;
  }) => {
    const generation = Number(data.generation);
    if (
      !data.name.trim() ||
      !Number.isInteger(generation) ||
      generation < 0 ||
      generation > 20
    ) {
      Alert.alert(
        "Check the family details",
        "Add a name and a generation from 0 to 20.",
      );
      return false;
    }

    // Read before saving: this is the person, and the dates, the form opened with.
    const before = editingFamilyMemberId
      ? snapshot?.familyMembers.find((member) => member.id === editingFamilyMemberId) ?? null
      : null;
    const unsaved: { kind: TreeDateKind; error: unknown }[] = [];

    const success = await runMutation(
      async (userId) => {
        const saved = editingFamilyMemberId
          ? await updateKulFamilyMember(userId, {
              memberId: editingFamilyMemberId,
              name: data.name.trim(),
              relationship: data.relationship.trim() || null,
              generation,
              parentId: data.parentId || null,
              spouseId: data.spouseId || null,
              isAlive: data.isAlive,
            })
          : await addKulFamilyMember(userId, {
              name: data.name.trim(),
              relationship: data.relationship.trim() || undefined,
              generation,
              parentId: data.parentId || undefined,
              spouseId: data.spouseId || undefined,
              isAlive: data.isAlive,
            });

        const writes = planTreeDateWrites({
          events: snapshot?.events ?? [],
          members: snapshot?.familyMembers ?? [],
          before,
          memberId: saved.id,
          name: data.name.trim(),
          spouseId: data.spouseId || null,
          dateOfBirth: data.dateOfBirth,
          anniversaryDate: data.anniversaryDate,
        });
        for (const write of writes) {
          try {
            await saveKulEvent(userId, write.input, write.eventId);
          } catch (error) {
            console.warn("Could not save a family tree date", error);
            unsaved.push({ kind: write.kind, error });
          }
        }

        return saved;
      },
      {
        reload: Boolean(data.dateOfBirth || data.anniversaryDate),
        apply: (saved) =>
          patchSnapshot((current) => ({
            ...current,
            familyMembers: editingFamilyMemberId
              ? current.familyMembers.map((member) =>
                  member.id === saved.id ? saved : member,
                )
              : [...current.familyMembers, saved].sort(
                  (a, b) => (a.generation ?? 0) - (b.generation ?? 0),
                ),
          })),
      },
    );

    if (success) {
      setEditingFamilyMemberId(null);
      setShowFamilyForm(false);
      if (unsaved.length > 0) {
        Alert.alert(
          `The ${unsaved.map((item) => item.kind).join(" and ")} was not saved`,
          describeFailure(unsaved[0].error, "The person was saved. Open them again and choose the date."),
        );
      }
      return true;
    }
    return false;
  };

  const beginEditFamilyMember = (member: KulSnapshot["familyMembers"][number]) => {
    setEditingFamilyMemberId(member.id);
    setShowFamilyForm(true);
  };

  const beginEditEvent = (event: KulEvent) => {
    setEditingEventId(event.id);
    setEventTitle(event.title);
    setEventType(event.event_type);
    setEventDescription(event.description ?? "");
    setEventMember(event.member_id ?? "");
    setEventDateSystem(event.date_system);
    setEventDate(event.event_date);
    setEventRecurring(event.event_type === "death_anniversary" ? true : event.recurring);
    if (event.date_system === "tithi") {
      setEventMasa(event.masa ?? 1);
      setEventPaksha(event.paksha ?? "shukla");
      setEventTithi(event.tithi ?? 1);
      setEventMonthSystem(event.month_system ?? kul?.calendarReference.monthSystem ?? "amanta");
      setEventMasaIsAdhika(event.masa_is_adhika);
    }
    setShowEventForm(true);
  };

  const beginEditLineage = () => {
    if (!kul) return;
    setLineageDraft({ ...kul.lineage });
    setCalendarLabel(kul.calendarReference.label);
    setCalendarTimezone(kul.calendarReference.timezone);
    setCalendarMonthSystem(kul.calendarReference.monthSystem);
    setCalendarLatitude(String(kul.calendarReference.latitude ?? 23.1765));
    setCalendarLongitude(String(kul.calendarReference.longitude ?? 75.7885));
    setEventMonthSystem(kul.calendarReference.monthSystem);
    setShowLineageForm(true);
  };

  const saveLineage = async () => {
    if (!lineageDraft || !kul) return;
    const latitude = Number(calendarLatitude);
    const longitude = Number(calendarLongitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !calendarTimezone.trim() || !calendarLabel.trim()) {
      Alert.alert("Check the family calendar", "Add a valid timezone, reference label, latitude, and longitude.");
      return;
    }
    const success = await runMutation(
      (userId) => updateKulLineage(userId, {
        ...lineageDraft,
        calendarReference: {
          label: calendarLabel.trim(),
          timezone: calendarTimezone.trim(),
          monthSystem: calendarMonthSystem,
          latitude,
          longitude,
        } satisfies KulCalendarReference,
      }),
      {
        reload: false,
        apply: () => patchSnapshot((current) => current.kul ? ({
          ...current,
          kul: { ...current.kul, lineage: lineageDraft, calendarReference: {
            label: calendarLabel.trim(), timezone: calendarTimezone.trim(), monthSystem: calendarMonthSystem, latitude, longitude,
          } },
        }) : current),
      },
    );
    if (success) setShowLineageForm(false);
  };

  const copyLineageForSankalpa = async () => {
    if (!kul) return;
    const lines = [
      kul.lineage.gotra ? `Gotra: ${kul.lineage.gotra}` : null,
      kul.lineage.pravara ? `Pravara: ${kul.lineage.pravara}` : null,
    ].filter((value): value is string => value !== null);
    if (lines.length === 0) {
      Alert.alert("Lineage not added", "A guardian can add the family Gotra or Pravara first.");
      return;
    }
    try {
      await Clipboard.setStringAsync(lines.join("\n"));
      Alert.alert("Copied", "Confirm the traditional sankalpa wording with your family or lineage guide.");
    } catch {
      Alert.alert("Could not copy", "Please try again.");
    }
  };

  const openPlaceInTirtha = (placeId: string) => {
    router.push({ pathname: "/(tabs)/tirtha", params: { kulPlaceId: placeId } });
  };

  const removeFamilyRecord = (member: KulSnapshot["familyMembers"][number]) => {
    Alert.alert("Remove family record?", `Remove ${member.name} from the family tree? Related links to this record will be cleared.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void runMutation(
        (userId) => deleteKulFamilyMember(userId, member.id),
        { reload: false, apply: () => {
          setSelectedFamilyMemberId((selectedId) => selectedId === member.id ? null : selectedId);
          patchSnapshot((current) => ({ ...current, familyMembers: current.familyMembers.filter((row) => row.id !== member.id).map((row) => ({ ...row, parent_id: row.parent_id === member.id ? null : row.parent_id, spouse_id: row.spouse_id === member.id ? null : row.spouse_id })) }));
        } },
      ) },
    ]);
  };

  // The day, its date and the reason all come from the server, so the family is read again after saving.
  const savePitruDay = (event: KulEvent, day: number | null) =>
    runMutation((userId) => saveKulPitruDay(userId, event.id, day));

  const removeFamilyEvent = (event: KulEvent) => {
    Alert.alert("Delete family date?", `Remove ${event.title} from this family's calendar?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void runMutation(
        (userId) => deleteKulEvent(userId, event.id),
        { reload: false, apply: () => patchSnapshot((current) => ({ ...current, events: current.events.filter((row) => row.id !== event.id) })) },
      ) },
    ]);
  };

  const addSearchResultToYatra = async (place: KulTirthaSearchResult) => {
    if (!currentUserId) return;
    const success = await runMutation(
      (userId) => addExistingKulTirthaWish(userId, place.id),
      { reload: false, apply: (wish) => patchSnapshot((current) => ({ ...current, tirthaWishes: current.tirthaWishes.some((item) => item.placeId === wish.placeId) ? current.tirthaWishes : [wish, ...current.tirthaWishes] })) },
    );
    if (success) setTirthaQuery("");
  };

  const setYatraStatus = (placeId: string, status: "wishlist" | "visited") => {
    void runMutation(
      (userId) => updateKulTirthaWish(userId, { placeId, status }),
      { reload: false, apply: (updated) => patchSnapshot((current) => ({ ...current, tirthaWishes: current.tirthaWishes.map((wish) => wish.placeId === updated.placeId ? updated : wish) })) },
    );
  };

  const removeYatraPlace = (placeId: string, name: string) => {
    Alert.alert("Remove from family Yatra?", `Remove ${name} from the shared list?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void runMutation(
        (userId) => deleteKulTirthaWish(userId, placeId),
        { reload: false, apply: () => patchSnapshot((current) => ({ ...current, tirthaWishes: current.tirthaWishes.filter((wish) => wish.placeId !== placeId) })) },
      ) },
    ]);
  };

  const leaveFamilyCircle = () => {
    if (!currentUserId) return;
    Alert.alert(
      "Leave this family circle?",
      "If other members remain, the oldest member becomes guardian when needed. If you are the last member, the Kutumb and its private family records are deleted.",
      [
        { text: "Stay", style: "cancel" },
        { text: "Leave", style: "destructive", onPress: () => void runMutation(
          (userId) => leaveOrRemoveKulMember(userId, userId),
          { reload: true },
        ) },
      ],
    );
  };

  const manageKulMember = (member: KulSnapshot["members"][number]) => {
    if (!currentUserId || snapshot?.role !== "guardian" || member.userId === currentUserId) return;
    const transfer = () => void runMutation((userId) => transferKulGuardian(userId, member.userId), { reload: true });
    const remove = () => Alert.alert("Remove this member?", "Their account will leave the Kutumb. Shared Kutumb records remain with the other members.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove member", style: "destructive", onPress: () => void runMutation((userId) => leaveOrRemoveKulMember(userId, member.userId), { reload: true }) },
    ]);
    Alert.alert(personLabel(member.profile), "Manage family access", [
      { text: "Cancel", style: "cancel" },
      { text: "Transfer guardian role", onPress: transfer },
      { text: "Remove member", style: "destructive", onPress: remove },
    ]);
  };

  return {
    handleSaveFamilyMemberFromModal,
    beginEditFamilyMember,
    beginEditEvent,
    beginEditLineage,
    saveLineage,
    copyLineageForSankalpa,
    openPlaceInTirtha,
    removeFamilyRecord,
    removeFamilyEvent,
    savePitruDay,
    addSearchResultToYatra,
    setYatraStatus,
    removeYatraPlace,
    leaveFamilyCircle,
    manageKulMember,
  };
}
