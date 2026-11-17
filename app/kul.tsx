import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";

import { Card } from "@/components/ui/Card";
import { PressableSurface } from "@/components/ui/PressableSurface";
import { SacredLoader } from "@/components/ui/SacredLoader";
import { Screen } from "@/components/ui/Screen";
import { AuthGate } from "@/components/ui/AuthGate";
import { parseDateOnly } from "@/lib/dateOnly";
import { KulInviteModal } from "@/components/kul/KulInviteModal";
import { VanshAddPersonModal } from "@/components/kul/VanshAddPersonModal";
import {
  computeVanshLayout,
  formatVanshHeritageLabel,
} from "@/lib/vanshLayout";
import { COLORS, FONTS, MIN_TOUCH_TARGET, RADII, TYPE, themeColor } from "@/lib/constants";
import { NAV_BAR_CLEARANCE } from "@/lib/nav-bar";
import { captureAppIdentity, useAppIdentity } from "@/lib/appIdentity";
import { isFetchCancelled } from "@/lib/api";
import { canRetainKulSnapshot } from "@/lib/kul-contract";
import {
  readKulSnapshotCache,
  writeKulSnapshotCache,
} from "@/lib/kulSnapshotCache";
import {
  addKulFamilyMember,
  addExistingKulTirthaWish,
  assignKulTask,
  createKul,
  deleteKulEvent,
  deleteKulFamilyMember,
  deleteKulTirthaWish,
  fetchKulSnapshot,
  joinKul,
  leaveOrRemoveKulMember,
  saveKulEvent,
  searchKulTirtha,
  sendKulMessage,
  transferKulGuardian,
  updateKulFamilyMember,
  updateKulLineage,
  updateKulName,
  updateKulTirthaWish,
  type KulCalendarReference,
  type KulEvent,
  type KulEventType,
  type KulLineage,
  type KulMonthSystem,
  type KulPaksha,
  type KulSnapshot,
  type KulTaskType,
  type KulTirthaSearchResult,
} from "@/lib/kul";
import { recordInteractionTiming, recordRefreshFailure, recordRouteOpen } from "@/lib/telemetry";
import { describeFailure } from "@/lib/user-facing-error";
import { EMOJIS, localIsoDate, personLabel } from "@/lib/kulScreenData";
import { type HubSection, SECTIONS } from "@/components/kul/kulHubSections";
import { Field, ActionButton } from "@/components/kul/KulFormParts";
import { KulVanshView } from "@/components/kul/KulVanshView";
import { KulFamilySection } from "@/components/kul/KulFamilySection";
import { KulPracticeSection } from "@/components/kul/KulPracticeSection";
import { KulSabhaSection } from "@/components/kul/KulSabhaSection";
import { KulHomeSection } from "@/components/kul/KulHomeSection";

export default function KulScreen() {
  const isDark = useColorScheme() === "dark";
  const theme = themeColor(isDark);
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ section?: string }>();
  const identity = useAppIdentity();
  const snapshotRef = useRef<KulSnapshot | null>(null);
  const activeOwnerRef = useRef<string | null>(null);
  const [snapshot, setSnapshot] = useState<KulSnapshot | null>(null);
  const [snapshotIsStale, setSnapshotIsStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<HubSection>(
    routeParams.section === "family" || routeParams.section === "sabha" || routeParams.section === "practice" || routeParams.section === "home"
      ? (routeParams.section as HubSection)
      : "family"
  );
  const [authGateVisible, setAuthGateVisible] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [working, setWorking] = useState(false);

  const [newKulName, setNewKulName] = useState("");
  const [newKulEmoji, setNewKulEmoji] = useState("🏡");
  const [isEditingKulName, setIsEditingKulName] = useState(false);
  const [editedKulName, setEditedKulName] = useState("");
  const [showKutumbInfo, setShowKutumbInfo] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [messageDraft, setMessageDraft] = useState("");

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskType, setTaskType] = useState<KulTaskType>("practice");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");

  const [showEventForm, setShowEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(localIsoDate());
  const [eventType, setEventType] = useState<KulEventType>("custom");
  const [eventDescription, setEventDescription] = useState("");
  const [eventMember, setEventMember] = useState("");
  const [eventRecurring, setEventRecurring] = useState(false);
  const [eventDateSystem, setEventDateSystem] = useState<"gregorian" | "tithi">("gregorian");
  const [eventMasa, setEventMasa] = useState(1);
  const [eventPaksha, setEventPaksha] = useState<KulPaksha>("shukla");
  const [eventTithi, setEventTithi] = useState(1);
  const [eventMonthSystem, setEventMonthSystem] = useState<KulMonthSystem>("amanta");
  const [eventMasaIsAdhika, setEventMasaIsAdhika] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const [showFamilyForm, setShowFamilyForm] = useState(false);
  const [editingFamilyMemberId, setEditingFamilyMemberId] = useState<string | null>(null);
  const [vanshViewMode, setVanshViewMode] = useState<"canvas" | "list">("canvas");
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState<string | null>(null);

  const [showLineageForm, setShowLineageForm] = useState(false);
  const [lineageDraft, setLineageDraft] = useState<KulLineage | null>(null);
  const [calendarLabel, setCalendarLabel] = useState("");
  const [calendarTimezone, setCalendarTimezone] = useState("Asia/Kolkata");
  const [calendarMonthSystem, setCalendarMonthSystem] = useState<KulMonthSystem>("amanta");
  const [calendarLatitude, setCalendarLatitude] = useState("23.1765");
  const [calendarLongitude, setCalendarLongitude] = useState("75.7885");

  const [tirthaQuery, setTirthaQuery] = useState("");
  const [tirthaSearchResults, setTirthaSearchResults] = useState<KulTirthaSearchResult[]>([]);
  const [tirthaSearchLoading, setTirthaSearchLoading] = useState(false);
  const [yatraFilter, setYatraFilter] = useState<"all" | "wishlist" | "visited">("all");

  const clearPrivateScreenState = useCallback(() => {
    snapshotRef.current = null;
    setSnapshot(null);
    setSnapshotIsStale(false);
    setLoading(true);
    setRefreshing(false);
    setError(null);
    setWorking(false);
    const initialSection = routeParams.section === "family" || routeParams.section === "sabha" || routeParams.section === "practice" || routeParams.section === "home"
      ? (routeParams.section as HubSection)
      : "home";
    setActiveSection(initialSection);
    setAuthGateVisible(false);
    setNewKulName("");
    setNewKulEmoji("🏡");
    setIsEditingKulName(false);
    setEditedKulName("");
    setInviteCode("");
    setMessageDraft("");
    setShowTaskForm(false);
    setTaskTitle("");
    setTaskDescription("");
    setTaskType("practice");
    setTaskAssignee("");
    setTaskDueDate("");
    setShowEventForm(false);
    setEventTitle("");
    setEventDate(localIsoDate());
    setEventType("custom");
    setEventDescription("");
    setEventMember("");
    setEventRecurring(false);
    setEventDateSystem("gregorian");
    setEventMasa(1);
    setEventPaksha("shukla");
    setEventTithi(1);
    setEventMonthSystem("amanta");
    setEventMasaIsAdhika(false);
    setEditingEventId(null);
    setShowFamilyForm(false);
    setEditingFamilyMemberId(null);
    setShowLineageForm(false);
    setLineageDraft(null);
    setCalendarLabel("");
    setCalendarTimezone("Asia/Kolkata");
    setCalendarMonthSystem("amanta");
    setCalendarLatitude("23.1765");
    setCalendarLongitude("75.7885");
    setTirthaQuery("");
    setTirthaSearchResults([]);
    setTirthaSearchLoading(false);
    setYatraFilter("all");
    setVanshViewMode("canvas");
    setSelectedFamilyMemberId(null);
  }, []);

  const loadSnapshot = useCallback(async (userId: string, isPull = false) => {
    const lease = captureAppIdentity();
    if (
      lease.identity.kind !== "authenticated" ||
      lease.identity.userId !== userId
    )
      return;
    const hadSnapshot = Boolean(snapshotRef.current);
    const startedAt = Date.now();
    let displayedCache = hadSnapshot;
    if (hadSnapshot) setRefreshing(isPull);
    else setLoading(true);

    // Read a bounded, encrypted, exact-owner disk snapshot in parallel with
    // the authoritative API request. If the live request wins the race, its
    // response remains authoritative and the older cache is ignored.
    if (!hadSnapshot) {
      void readKulSnapshotCache(userId).then((cached) => {
        if (!cached || !lease.isCurrent() || snapshotRef.current) return;
        snapshotRef.current = cached.snapshot;
        setSnapshot(cached.snapshot);
        setSnapshotIsStale(true);
        setError(null);
        setLoading(false);
        displayedCache = true;
      });
    }
    try {
      const next = await fetchKulSnapshot(userId);
      if (!lease.isCurrent()) return;
      snapshotRef.current = next;
      setSnapshot(next);
      setSnapshotIsStale(false);
      setError(null);
      void writeKulSnapshotCache(next);
      recordRouteOpen({ kind: "authenticated", userId }, "kul", {
        cacheHit: displayedCache,
        stale: false,
        durationMs: Date.now() - startedAt,
      });
    } catch (loadError) {
      if (!lease.isCurrent()) return;
      const hasFallback = Boolean(snapshotRef.current);
      if (!isFetchCancelled(loadError)) {
        recordRefreshFailure({ kind: "authenticated", userId }, "kul", {
          reason: "unknown",
          hadCachedData: hasFallback,
        });
      }
      setSnapshotIsStale(hasFallback);
      setError(hasFallback
        ? "Showing saved family information. Messages and date calculations may be out of date."
        : isFetchCancelled(loadError)
          ? "The connection paused before your family circle loaded. Tap Retry when ready."
          : "We couldn’t reach your family circle. Check your connection and try again.");
    } finally {
      if (lease.isCurrent()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (identity.kind === "authenticated") {
        const changedOwner = activeOwnerRef.current !== identity.userId;
        if (changedOwner) {
          // Drafts and snapshots are private to the account that created them.
          clearPrivateScreenState();
          activeOwnerRef.current = identity.userId;
        }
        if (
          !canRetainKulSnapshot(snapshotRef.current?.userId, identity.userId)
        ) {
          // KUL messages and family records are private. Never leave the
          // previous account's snapshot visible while the next account loads.
          snapshotRef.current = null;
          setSnapshot(null);
          setSnapshotIsStale(false);
          setLoading(true);
          setError(null);
        }
        void loadSnapshot(identity.userId);
      } else {
        if (activeOwnerRef.current !== null) clearPrivateScreenState();
        activeOwnerRef.current = null;
        snapshotRef.current = null;
        setSnapshot(null);
        setSnapshotIsStale(false);
        setLoading(identity.kind === "loading");
        setError(null);
      }
    }, [clearPrivateScreenState, identity, loadSnapshot]),
  );

  const currentUserId =
    identity.kind === "authenticated" ? identity.userId : null;
  useEffect(() => {
    if (routeParams.section === "family" || routeParams.section === "sabha" || routeParams.section === "practice" || routeParams.section === "home") {
      setActiveSection(routeParams.section);
    }
  }, [routeParams.section]);
  const kul = snapshot?.kul ?? null;
  const memberNameById = useMemo(() => {
    const result = new Map<string, string>();
    for (const member of snapshot?.members ?? []) {
      result.set(member.userId, personLabel(member.profile));
    }
    return result;
  }, [snapshot?.members]);
  const deceasedFamilyMembers = useMemo(
    () => (snapshot?.familyMembers ?? []).filter((member) => !member.is_alive),
    [snapshot?.familyMembers],
  );
  const familyMemberById = useMemo(
    () => new Map((snapshot?.familyMembers ?? []).map((member) => [member.id, member])),
    [snapshot?.familyMembers],
  );
  const familyTreeLayout = useMemo(
    () => computeVanshLayout(snapshot?.familyMembers ?? [], kul?.lineage),
    [snapshot?.familyMembers, kul?.lineage],
  );
  const familyTreeNodeById = useMemo(
    () => new Map(familyTreeLayout.nodes.map((node) => [node.data.id, node])),
    [familyTreeLayout.nodes],
  );
  const selectedFamilyMember = selectedFamilyMemberId
    ? familyMemberById.get(selectedFamilyMemberId) ?? null
    : null;
  const selectedTreeNode = selectedFamilyMember
    ? familyTreeNodeById.get(selectedFamilyMember.id) ?? null
    : null;
  const selectedHeritageLabel = formatVanshHeritageLabel(kul?.lineage);
  const upcomingEvents = useMemo(() => {
    const today = snapshot?.today ?? localIsoDate();
    return (snapshot?.events ?? [])
      .map((event) => ({ event, date: event.resolved_civil_date }))
      .filter((entry) => entry.date === null || entry.date >= today)
      .sort((a, b) => (a.date ?? "9999-12-31").localeCompare(b.date ?? "9999-12-31"))
      .slice(0, 5);
  }, [snapshot?.events, snapshot?.today]);
  const pendingTasks = useMemo(
    () => (snapshot?.tasks ?? []).filter((task) => !task.completed),
    [snapshot?.tasks],
  );

  const patchSnapshot = useCallback((update: (current: KulSnapshot) => KulSnapshot) => {
    const current = snapshotRef.current;
    if (!current) return;
    const next = update(current);
    snapshotRef.current = next;
    setSnapshot(next);
    void writeKulSnapshotCache(next);
  }, []);

  const tirthaSearchRequestRef = useRef(0);
  useEffect(() => {
    const query = tirthaQuery.trim();
    if (identity.kind !== "authenticated" || activeSection !== "family" || query.length < 2) {
      tirthaSearchRequestRef.current += 1;
      setTirthaSearchResults([]);
      setTirthaSearchLoading(false);
      return;
    }
    const requestId = ++tirthaSearchRequestRef.current;
    const lease = captureAppIdentity();
    const timer = setTimeout(() => {
      const startedAt = Date.now();
      setTirthaSearchLoading(true);
      void searchKulTirtha(identity.userId, query)
        .then((results) => {
          if (requestId !== tirthaSearchRequestRef.current || !lease.isCurrent()) return;
          setTirthaSearchResults(results);
        })
        .catch(() => {
          if (requestId !== tirthaSearchRequestRef.current || !lease.isCurrent()) return;
          setTirthaSearchResults([]);
        })
        .finally(() => {
          if (requestId === tirthaSearchRequestRef.current && lease.isCurrent()) {
            setTirthaSearchLoading(false);
            recordInteractionTiming({ kind: "authenticated", userId: identity.userId }, "kul_tirtha_search", Date.now() - startedAt);
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      if (tirthaSearchRequestRef.current === requestId) {
        tirthaSearchRequestRef.current += 1;
      }
    };
  }, [activeSection, identity, tirthaQuery]);

  const runMutation = useCallback(
    async <T,>(
      operation: (userId: string) => Promise<T>,
      options: { apply?: (result: T) => void; reload?: boolean; successMessage?: string } = {},
    ): Promise<boolean> => {
      if (!currentUserId) {
        setAuthGateVisible(true);
        return false;
      }
      if (snapshotIsStale) {
        Alert.alert(
          "Refresh your family circle",
          "Reconnect and refresh before changing family details, so this action uses your latest role and membership.",
        );
        return false;
      }
      const lease = captureAppIdentity();
      if (
        lease.identity.kind !== "authenticated" ||
        lease.identity.userId !== currentUserId
      )
        return false;
      setWorking(true);
      const startedAt = Date.now();
      try {
        const result = await operation(currentUserId);
        if (!lease.isCurrent()) return false;
        options.apply?.(result);
        if (options.reload !== false) await loadSnapshot(currentUserId, true);
        recordInteractionTiming({ kind: "authenticated", userId: currentUserId }, "kul_mutation", Date.now() - startedAt);
        if (options.successMessage) Alert.alert("Kutumb", options.successMessage);
        return true;
      } catch (mutationError) {
        if (lease.isCurrent()) recordInteractionTiming({ kind: "authenticated", userId: currentUserId }, "kul_mutation", Date.now() - startedAt);
        if (lease.isCurrent()) {
          const userMessage = describeFailure(
            mutationError,
            "Could not save family details. Please check your connection and try again.",
          );
          Alert.alert("Could not complete that action", userMessage);
        }
        return false;
      } finally {
        if (lease.isCurrent()) setWorking(false);
      }
    },
    [currentUserId, loadSnapshot, snapshotIsStale],
  );

  const handleCreateKul = async () => {
    const name = newKulName.trim();
    if (name.length < 2) {
      Alert.alert(
        "Add a family name",
        "Use at least two characters for your Kutumb name.",
      );
      return;
    }
    const success = await runMutation((userId) =>
      createKul(userId, { name, emoji: newKulEmoji }),
    );
    if (success) setNewKulName("");
  };

  const handleSaveKulName = async () => {
    const name = editedKulName.trim();
    if (name.length < 2) {
      Alert.alert(
        "Add a family name",
        "Use at least two characters for your family circle name.",
      );
      return;
    }
    const success = await runMutation(
      (userId) => updateKulName(userId, { name }),
      {
        successMessage: "Family circle name updated.",
      },
    );
    if (success) {
      setIsEditingKulName(false);
    }
  };

  const handleJoinKul = async () => {
    const code = inviteCode.trim().toUpperCase();
    if (!code) {
      Alert.alert(
        "Enter an invite code",
        "Ask a family guardian for their Kutumb invite code.",
      );
      return;
    }
    const success = await runMutation((userId) => joinKul(userId, code));
    if (success) setInviteCode("");
  };

  const handleSendMessage = async () => {
    const content = messageDraft.trim();
    if (!content) return;
    const success = await runMutation(
      (userId) => sendKulMessage(userId, content),
      {
        reload: false,
        apply: (message) => patchSnapshot((current) => ({
          ...current,
          messages: [...current.messages, message]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .slice(-30),
        })),
      },
    );
    if (success) setMessageDraft("");
  };

  const handleAssignTask = async () => {
    if (!taskTitle.trim() || !taskAssignee) {
      Alert.alert(
        "Complete the task details",
        "Add a title and choose a family member.",
      );
      return;
    }
    const success = await runMutation(
      (userId) => assignKulTask(userId, {
        title: taskTitle.trim(),
        description: taskDescription.trim() || undefined,
        taskType,
        assignedTo: taskAssignee,
        dueDate: taskDueDate.trim() || undefined,
      }),
      {
        reload: false,
        apply: (task) => patchSnapshot((current) => ({
          ...current,
          tasks: [...current.tasks, task]
            .sort((a, b) => Number(a.completed) - Number(b.completed) ||
              (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31"))
            .slice(0, 25),
        })),
      },
    );
    if (success) {
      setTaskTitle("");
      setTaskDescription("");
      setTaskDueDate("");
      setShowTaskForm(false);
    }
  };

  const handleAddEvent = async () => {
    if (!eventTitle.trim() || (eventDateSystem === "gregorian" && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate.trim()))) {
      Alert.alert("Add a name and date", eventDateSystem === "gregorian" ? "Use a date in YYYY-MM-DD format." : "Choose a lunar month, paksha, and tithi.");
      return;
    }
    if (eventType === "death_anniversary") {
      const selectedMember = familyMemberById.get(eventMember);
      if (!selectedMember || selectedMember.is_alive) {
        Alert.alert(
          "Choose a deceased family member",
          "Mark the person as deceased in your family tree, then link their remembrance date here.",
        );
        return;
      }
      if (eventDateSystem === "gregorian" && !eventRecurring) {
        Alert.alert("Yearly remembrance", "A family remembrance date must repeat yearly.");
        return;
      }
    }
    const common = {
      title: eventTitle.trim(),
      eventType,
      description: eventDescription.trim() || undefined,
      memberId: eventMember || undefined,
    };
    const input = eventDateSystem === "tithi"
      ? { ...common, dateSystem: "tithi" as const, recurring: true as const, masa: eventMasa, paksha: eventPaksha, tithi: eventTithi, monthSystem: eventMonthSystem, masaIsAdhika: eventMasaIsAdhika }
      : { ...common, dateSystem: "gregorian" as const, eventDate: eventDate.trim(), recurring: eventRecurring };
    const success = await runMutation(
      (userId) => saveKulEvent(userId, input, editingEventId ?? undefined),
      {
        reload: false,
        apply: (saved) => patchSnapshot((current) => ({
          ...current,
          events: editingEventId
            ? current.events.map((event) => event.id === saved.id ? saved : event)
            : [...current.events, saved],
        })),
      },
    );
    if (success) {
      setEventTitle("");
      setEventDescription("");
      setEventMember("");
      setEventRecurring(false);
      setEventDateSystem("gregorian");
      setEditingEventId(null);
      setShowEventForm(false);
    }
  };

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
            });

        if (data.dateOfBirth && parseDateOnly(data.dateOfBirth)) {
          try {
            await saveKulEvent(userId, {
              title: `${data.name.trim()}'s Birthday`,
              eventType: "birthday",
              description: `${data.name.trim()}'s Date of Birth`,
              memberId: saved.id,
              dateSystem: "gregorian",
              eventDate: data.dateOfBirth,
              recurring: true,
            });
          } catch (e) {
            console.warn("Could not save birthday event", e);
          }
        }

        if (data.anniversaryDate && parseDateOnly(data.anniversaryDate)) {
          try {
            await saveKulEvent(userId, {
              title: `${data.name.trim()}'s Anniversary`,
              eventType: "anniversary",
              description: `${data.name.trim()}'s Wedding Anniversary`,
              memberId: saved.id,
              dateSystem: "gregorian",
              eventDate: data.anniversaryDate,
              recurring: true,
            });
          } catch (e) {
            console.warn("Could not save anniversary event", e);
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

  if (identity.kind === "loading" || (loading && !snapshot && currentUserId)) {
    return (
      <Screen header={{ title: "Kutumb (कुटुम्ब)" }}>
        <SacredLoader
          title="Opening your family circle"
          subtitle="Bringing your family space together…"
        />
      </Screen>
    );
  }

  if (identity.kind === "authenticated" && kul && snapshot && activeSection === "family") {
    return (
      <KulVanshView
        isDark={isDark}
        theme={theme}
        snapshot={snapshot}
        setActiveSection={setActiveSection}
        working={working}
        setShowFamilyForm={setShowFamilyForm}
        showFamilyForm={showFamilyForm}
        setEditingFamilyMemberId={setEditingFamilyMemberId}
        editingFamilyMemberId={editingFamilyMemberId}
        vanshViewMode={vanshViewMode}
        setVanshViewMode={setVanshViewMode}
        selectedFamilyMemberId={selectedFamilyMemberId}
        setSelectedFamilyMemberId={setSelectedFamilyMemberId}
        setShowLineageForm={setShowLineageForm}
        showLineageForm={showLineageForm}
        lineageDraft={lineageDraft}
        setLineageDraft={setLineageDraft}
        calendarLabel={calendarLabel}
        setCalendarLabel={setCalendarLabel}
        calendarTimezone={calendarTimezone}
        setCalendarTimezone={setCalendarTimezone}
        calendarMonthSystem={calendarMonthSystem}
        setCalendarMonthSystem={setCalendarMonthSystem}
        kul={kul}
        familyMemberById={familyMemberById}
        familyTreeLayout={familyTreeLayout}
        selectedFamilyMember={selectedFamilyMember}
        selectedTreeNode={selectedTreeNode}
        handleSaveFamilyMemberFromModal={handleSaveFamilyMemberFromModal}
        beginEditFamilyMember={beginEditFamilyMember}
        beginEditLineage={beginEditLineage}
        saveLineage={saveLineage}
        copyLineageForSankalpa={copyLineageForSankalpa}
        removeFamilyRecord={removeFamilyRecord}
      />
    );
  }

  return (
    <Screen
      header={{ title: "Kutumb (कुटुम्ब)" }}
      style={{ paddingHorizontal: 16 }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            currentUserId ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void loadSnapshot(currentUserId, true)}
                tintColor={theme.brand}
              />
            ) : undefined
          }
          contentContainerStyle={{
            paddingTop: 16,
            paddingBottom: NAV_BAR_CLEARANCE + 160,
            gap: 16,
          }}
        >
        {identity.kind !== "authenticated" ? (
          <Card
            elevated
            tone="auto"
            style={{
              backgroundColor: theme.card,
              borderColor: theme.border,
              gap: 12,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Text style={{ fontSize: 30 }}>🏡</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
                  Your family circle
                </Text>
                <Text style={{ ...TYPE.body, color: theme.dim, marginTop: 3 }}>
                  Create a Kutumb or join your family with an invite code.
                </Text>
              </View>
            </View>
            <ActionButton
              label="Sign in to continue"
              icon="lock"
              onPress={() => setAuthGateVisible(true)}
              theme={theme}
              isDark={isDark}
            />
          </Card>
        ) : null}

        {identity.kind === "authenticated" && snapshot && snapshotIsStale ? (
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
        ) : null}

        {identity.kind === "authenticated" && !snapshot && error ? (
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
        ) : null}

        {identity.kind === "authenticated" && snapshot && !kul ? (
          <>
            <Card
              elevated
              tone="auto"
              style={{
                backgroundColor: theme.card,
                borderColor: theme.border,
                gap: 14,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <Text style={{ fontSize: 30 }}>🏡</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
                    Start your Kutumb (कुटुम्ब)
                  </Text>
                  <Text
                    style={{ ...TYPE.body, color: theme.dim, marginTop: 3 }}
                  >
                    Bring family practice, meaningful dates, and stories
                    together in a private circle.
                  </Text>
                </View>
              </View>
              <Field
                accessibilityLabel="Kutumb family name"
                value={newKulName}
                onChangeText={setNewKulName}
                placeholder="For example, Sharma Family"
                theme={theme}
                maxLength={60}
              />
              <View style={{ flexDirection: "row", gap: 8 }}>
                {EMOJIS.map((emoji) => (
                  <PressableSurface
                    key={emoji}
                    accessibilityLabel={`Choose ${emoji} family emblem`}
                    accessibilityState={{ selected: newKulEmoji === emoji }}
                    onPress={() => setNewKulEmoji(emoji)}
                    haptic="selection"
                    style={{
                      width: 48,
                      height: 48,
                      minHeight: 48,
                      borderRadius: 24,
                      borderWidth: 1,
                      borderColor:
                        newKulEmoji === emoji ? theme.brand : theme.border,
                      backgroundColor:
                        newKulEmoji === emoji
                          ? theme.brandSoft
                          : theme.cardSoft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 22 }}>{emoji}</Text>
                  </PressableSurface>
                ))}
              </View>
              <ActionButton
                label={working ? "Creating…" : "Create Kutumb"}
                icon="plus"
                disabled={working}
                onPress={() => void handleCreateKul()}
                theme={theme}
                isDark={isDark}
              />
            </Card>
            <Card
              tone="auto"
              style={{
                backgroundColor: theme.card,
                borderColor: theme.border,
                gap: 12,
              }}
            >
              <Text style={{ ...TYPE.cardHeading, color: theme.text }}>
                Already have an invite?
              </Text>
              <Text style={{ ...TYPE.body, color: theme.dim }}>
                Enter the code shared by your family guardian.
              </Text>
              <Field
                accessibilityLabel="Kutumb invite code"
                value={inviteCode}
                onChangeText={(value) => setInviteCode(value.toUpperCase())}
                placeholder="Invite code"
                theme={theme}
                maxLength={16}
              />
              <ActionButton
                label={working ? "Joining…" : "Join Kutumb"}
                icon="log-in"
                disabled={working}
                onPress={() => void handleJoinKul()}
                theme={theme}
                isDark={isDark}
                secondary
              />
            </Card>
          </>
        ) : null}

        {identity.kind === "authenticated" && kul && snapshot ? (
          <>
            <Card
              elevated
              tone="auto"
              style={{
                backgroundColor: theme.card,
                borderColor: theme.premiumBorder,
                gap: 14,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 18,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: theme.brandSoft,
                  }}
                >
                  <Text style={{ fontSize: 28 }}>{kul.avatarEmoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  {/* Kutumb eyebrow with English meaning and (i) info button */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.serifBold, lineHeight: 18 }}>
                      Kutumb (कुटुम्ब)
                    </Text>
                    <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 18 }}>
                      · Family Sanctuary
                    </Text>
                    <PressableSurface
                      accessibilityRole="button"
                      accessibilityLabel="About Kutumb"
                      accessibilityHint="Learn about Kutumb and its meaning"
                      onPress={() => setShowKutumbInfo(true)}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        backgroundColor: theme.brandSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather name="info" size={11} color={theme.brand} />
                    </PressableSurface>
                  </View>
                  {isEditingKulName ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <TextInput
                        value={editedKulName}
                        onChangeText={setEditedKulName}
                        style={{
                          flex: 1,
                          ...TYPE.title,
                          lineHeight: 28,
                          color: theme.text,
                          borderBottomWidth: 1.5,
                          borderColor: theme.brand,
                          paddingVertical: 2,
                        }}
                        placeholder="Family circle name"
                        placeholderTextColor={theme.dim}
                        autoFocus
                        maxLength={60}
                      />
                      <PressableSurface
                        accessibilityLabel="Save family name"
                        onPress={handleSaveKulName}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          backgroundColor: theme.brand,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        disabled={working || !editedKulName.trim()}
                      >
                        {working ? (
                          <ActivityIndicator size="small" color={COLORS.onMediaWhite} />
                        ) : (
                          <Feather name="check" size={16} color={COLORS.onMediaWhite} />
                        )}
                      </PressableSurface>
                      <PressableSurface
                        accessibilityLabel="Cancel editing family name"
                        onPress={() => setIsEditingKulName(false)}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          backgroundColor: theme.cardSoft,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Feather name="x" size={16} color={theme.dim} />
                      </PressableSurface>
                    </View>
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text
                        style={{ ...TYPE.hero, color: theme.text, flex: 1, lineHeight: 32 }}
                        numberOfLines={2}
                      >
                        {kul.name}
                      </Text>
                      {snapshot.role === "guardian" && (
                        <PressableSurface
                          accessibilityLabel="Edit family name"
                          onPress={() => {
                            setEditedKulName(kul.name);
                            setIsEditingKulName(true);
                          }}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 15,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: theme.brandSoft,
                          }}
                        >
                          <Feather name="edit-2" size={14} color={theme.brand} />
                        </PressableSurface>
                      )}
                    </View>
                  )}
                  <Text
                    style={{ ...TYPE.caption, color: theme.dim, marginTop: 2, lineHeight: 18 }}
                  >
                    {snapshot.members.length} family{" "}
                    {snapshot.members.length === 1 ? "member" : "members"} ·{" "}
                    {snapshot.role === "guardian" ? "Guardian" : "Member"}
                  </Text>
                </View>
              </View>
              {snapshot.role === "guardian" && (
                <View
                  style={{
                    borderRadius: 16,
                    padding: 12,
                    backgroundColor: theme.cardSoft,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...TYPE.caption, color: theme.dim }}>
                      Family invitation link & QR
                    </Text>
                    <Text
                      selectable
                      style={{
                        ...TYPE.label,
                        color: theme.text,
                        letterSpacing: 1.2,
                        marginTop: 2,
                      }}
                    >
                      {kul.inviteCode ? `Code: ${kul.inviteCode}` : "Share Link"}
                    </Text>
                  </View>
                  <PressableSurface
                    accessibilityLabel="Open universal invite link and QR modal"
                    onPress={() => setShowInviteModal(true)}
                    haptic="selection"
                    style={{
                      minHeight: MIN_TOUCH_TARGET,
                      borderRadius: 12,
                      paddingHorizontal: 14,
                      backgroundColor: theme.brand,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Feather name="share-2" size={16} color={COLORS.ink} />
                    <Text style={{ ...TYPE.label, color: COLORS.ink }}>
                      Invite
                    </Text>
                  </PressableSurface>
                </View>
              )}
            </Card>

            {/* Sacred Card-Style Section Menu */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {SECTIONS.map((section) => {
                const selected = activeSection === section.id;
                return (
                  <PressableSurface
                    key={section.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setActiveSection(section.id)}
                    haptic="selection"
                    style={{
                      flex: 1,
                      minHeight: 74,
                      borderRadius: 18,
                      borderWidth: selected ? 1.5 : 1,
                      borderColor: selected ? theme.brand : theme.border,
                      backgroundColor: selected ? theme.brandSoft : theme.card,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: 10,
                      paddingHorizontal: 4,
                      gap: 4,
                      shadowColor: selected ? theme.brand : COLORS.darkBg,
                      shadowOpacity: selected ? 0.25 : 0.04,
                      shadowRadius: selected ? 8 : 2,
                      elevation: selected ? 3 : 1,
                    }}
                  >
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: selected ? theme.brand : theme.cardSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather
                        name={section.icon}
                        size={14}
                        color={selected ? COLORS.onMediaWhite : theme.dim}
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        ...TYPE.label,
                        fontSize: 12,
                        fontFamily: selected ? FONTS.sansSemiBold : FONTS.sansMedium,
                        color: selected ? theme.brand : theme.text,
                        lineHeight: 15,
                      }}
                    >
                      {section.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        ...TYPE.caption,
                        fontSize: 9.5,
                        color: selected ? theme.brand : theme.dim,
                        lineHeight: 12,
                      }}
                    >
                      {section.subtitle}
                    </Text>
                  </PressableSurface>
                );
              })}
            </View>

            {activeSection === "home" ? (
              <KulHomeSection
                isDark={isDark}
                theme={theme}
                router={router}
                snapshot={snapshot}
                setActiveSection={setActiveSection}
                working={working}
                showEventForm={showEventForm}
                setShowEventForm={setShowEventForm}
                eventTitle={eventTitle}
                setEventTitle={setEventTitle}
                eventDate={eventDate}
                setEventDate={setEventDate}
                eventType={eventType}
                setEventType={setEventType}
                eventDescription={eventDescription}
                setEventDescription={setEventDescription}
                eventMember={eventMember}
                setEventMember={setEventMember}
                setEventRecurring={setEventRecurring}
                eventRecurring={eventRecurring}
                eventDateSystem={eventDateSystem}
                setEventDateSystem={setEventDateSystem}
                eventMasa={eventMasa}
                setEventMasa={setEventMasa}
                eventPaksha={eventPaksha}
                setEventPaksha={setEventPaksha}
                eventTithi={eventTithi}
                setEventTithi={setEventTithi}
                setEventMonthSystem={setEventMonthSystem}
                eventMonthSystem={eventMonthSystem}
                eventMasaIsAdhika={eventMasaIsAdhika}
                setEventMasaIsAdhika={setEventMasaIsAdhika}
                editingEventId={editingEventId}
                setEditingEventId={setEditingEventId}
                currentUserId={currentUserId}
                kul={kul}
                memberNameById={memberNameById}
                deceasedFamilyMembers={deceasedFamilyMembers}
                familyMemberById={familyMemberById}
                upcomingEvents={upcomingEvents}
                pendingTasks={pendingTasks}
                handleAddEvent={handleAddEvent}
                beginEditEvent={beginEditEvent}
                removeFamilyEvent={removeFamilyEvent}
                manageKulMember={manageKulMember}
              />
            ) : null}

            {activeSection === "sabha" ? (
              <KulSabhaSection
                isDark={isDark}
                theme={theme}
                snapshot={snapshot}
                working={working}
                messageDraft={messageDraft}
                setMessageDraft={setMessageDraft}
                memberNameById={memberNameById}
                handleSendMessage={handleSendMessage}
              />
            ) : null}

            {activeSection === "practice" ? (
              <KulPracticeSection
                isDark={isDark}
                theme={theme}
                router={router}
                snapshot={snapshot}
                working={working}
                showTaskForm={showTaskForm}
                setShowTaskForm={setShowTaskForm}
                taskTitle={taskTitle}
                setTaskTitle={setTaskTitle}
                taskDescription={taskDescription}
                setTaskDescription={setTaskDescription}
                taskType={taskType}
                setTaskType={setTaskType}
                taskAssignee={taskAssignee}
                setTaskAssignee={setTaskAssignee}
                taskDueDate={taskDueDate}
                setTaskDueDate={setTaskDueDate}
                currentUserId={currentUserId}
                memberNameById={memberNameById}
                patchSnapshot={patchSnapshot}
                runMutation={runMutation}
                handleAssignTask={handleAssignTask}
              />
            ) : null}

            {activeSection === "family" ? (
              <KulFamilySection
                isDark={isDark}
                theme={theme}
                router={router}
                snapshot={snapshot}
                working={working}
                setShowFamilyForm={setShowFamilyForm}
                setEditingFamilyMemberId={setEditingFamilyMemberId}
                vanshViewMode={vanshViewMode}
                setVanshViewMode={setVanshViewMode}
                selectedFamilyMemberId={selectedFamilyMemberId}
                setSelectedFamilyMemberId={setSelectedFamilyMemberId}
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
                calendarLatitude={calendarLatitude}
                setCalendarLatitude={setCalendarLatitude}
                calendarLongitude={calendarLongitude}
                setCalendarLongitude={setCalendarLongitude}
                tirthaQuery={tirthaQuery}
                setTirthaQuery={setTirthaQuery}
                tirthaSearchResults={tirthaSearchResults}
                tirthaSearchLoading={tirthaSearchLoading}
                yatraFilter={yatraFilter}
                setYatraFilter={setYatraFilter}
                kul={kul}
                familyMemberById={familyMemberById}
                familyTreeLayout={familyTreeLayout}
                selectedFamilyMember={selectedFamilyMember}
                selectedTreeNode={selectedTreeNode}
                selectedHeritageLabel={selectedHeritageLabel}
                beginEditFamilyMember={beginEditFamilyMember}
                beginEditLineage={beginEditLineage}
                saveLineage={saveLineage}
                copyLineageForSankalpa={copyLineageForSankalpa}
                openPlaceInTirtha={openPlaceInTirtha}
                removeFamilyRecord={removeFamilyRecord}
                addSearchResultToYatra={addSearchResultToYatra}
                setYatraStatus={setYatraStatus}
                removeYatraPlace={removeYatraPlace}
                leaveFamilyCircle={leaveFamilyCircle}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
      <AuthGate
        visible={authGateVisible}
        onClose={() => setAuthGateVisible(false)}
        title="Join your Kutumb"
        message="Sign in to create or join a private family circle."
      />
      {kul && currentUserId && snapshot?.role === "guardian" ? (
        <KulInviteModal
          visible={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          userId={currentUserId}
          isGuardian
          manualInviteCode={kul.inviteCode ?? ""}
          kulName={kul.name}
          avatarEmoji={kul.avatarEmoji}
          theme={theme}
          isDark={isDark}
        />
      ) : null}
      {showFamilyForm && snapshot && snapshot.role === "guardian" ? (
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
          isDark={isDark}
        />
      ) : null}
      {showKutumbInfo ? (
        <Modal
          visible={showKutumbInfo}
          transparent
          animationType="fade"
          onRequestClose={() => setShowKutumbInfo(false)}
        >
          <Pressable
            onPress={() => setShowKutumbInfo(false)}
            style={{
              flex: 1,
              backgroundColor: COLORS.celebrationScrim,
              justifyContent: "center",
              alignItems: "center",
              padding: 20,
            }}
          >
            <Pressable
              onPress={(event) => event.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 360,
                borderRadius: RADII.xl,
                backgroundColor: theme.card,
                borderColor: theme.border,
                borderWidth: 1,
                padding: 22,
                gap: 12,
                shadowColor: COLORS.black,
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 8,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <Text style={{ fontSize: 20 }}>🪔</Text>
                  <Text style={{ ...TYPE.title, color: theme.text, fontFamily: FONTS.serifBold, flex: 1, lineHeight: 24 }}>
                    Kutumb · कुटुम्ब
                  </Text>
                </View>
                <PressableSurface
                  accessibilityLabel="Close"
                  onPress={() => setShowKutumbInfo(false)}
                  style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: theme.cardSoft, alignItems: "center", justifyContent: "center" }}
                >
                  <Feather name="x" size={16} color={theme.dim} />
                </PressableSurface>
              </View>

              <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>
                Sacred Family Sanctuary & Lineage
              </Text>

              <Text style={{ ...TYPE.body, color: theme.text, lineHeight: 22 }}>
                <Text style={{ fontFamily: FONTS.sansSemiBold, color: theme.brandStrong }}>Kutumba</Text> is the ancient Sanskrit term for the sacred household, family clan, and spiritual hearth, celebrated in the timeless adage <Text style={{ fontFamily: FONTS.serifBold, fontStyle: "italic" }}>Vasudhaiva Kutumbakam</Text> (&quot;The world is one family&quot;).
              </Text>

              <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 18, borderTopWidth: 1, borderTopColor: theme.borderSoft, paddingTop: 10 }}>
                In Shoonaya, your Kutumb is a private generational sanctuary to preserve ancestral lineage (Vansh), share daily practice (Japa &amp; Nitya Karma), and nurture shared sacred roots.
              </Text>

              <ActionButton
                label="Understood"
                onPress={() => setShowKutumbInfo(false)}
                theme={theme}
                isDark={isDark}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </Screen>
  );
}

