import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import { Card } from "@/components/ui/Card";
import { SacredLoader } from "@/components/ui/SacredLoader";
import { Screen } from "@/components/ui/Screen";
import { AuthGate } from "@/components/ui/AuthGate";
import { KulInviteModal } from "@/components/kul/KulInviteModal";
import { VanshAddPersonModal } from "@/components/kul/VanshAddPersonModal";
import {
  computeVanshLayout,
  formatVanshHeritageLabel,
} from "@/lib/vanshLayout";
import { COLORS, TYPE, themeColor } from "@/lib/constants";
import { NAV_BAR_CLEARANCE } from "@/lib/nav-bar";
import { captureAppIdentity, useAppIdentity } from "@/lib/appIdentity";
import { isFetchCancelled } from "@/lib/api";
import { canRetainKulSnapshot } from "@/lib/kul-contract";
import {
  readKulSnapshotCache,
  writeKulSnapshotCache,
} from "@/lib/kulSnapshotCache";
import {
  fetchKulSnapshot,
  searchKulTirtha,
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
import { localIsoDate, personLabel } from "@/lib/kulScreenData";
import { type HubSection } from "@/components/kul/kulHubSections";
import { ActionButton } from "@/components/kul/KulFormParts";
import { KulVanshView } from "@/components/kul/KulVanshView";
import { KulFamilySection } from "@/components/kul/KulFamilySection";
import { KulPracticeSection } from "@/components/kul/KulPracticeSection";
import { KulSabhaSection } from "@/components/kul/KulSabhaSection";
import { KulHomeSection } from "@/components/kul/KulHomeSection";
import { KulInfoModal } from "@/components/kul/KulInfoModal";
import { KulSectionTabs } from "@/components/kul/KulSectionTabs";
import { KulHeaderCard } from "@/components/kul/KulHeaderCard";
import { KulSetupCards } from "@/components/kul/KulSetupCards";
import { useKulCircleActions } from "@/hooks/useKulCircleActions";
import { useKulRecordActions } from "@/hooks/useKulRecordActions";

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

  const {
    handleCreateKul,
    handleSaveKulName,
    handleJoinKul,
    handleSendMessage,
    handleAssignTask,
    handleAddEvent,
  } = useKulCircleActions({
    newKulName,
    setNewKulName,
    newKulEmoji,
    setIsEditingKulName,
    editedKulName,
    inviteCode,
    setInviteCode,
    messageDraft,
    setMessageDraft,
    setShowTaskForm,
    taskTitle,
    setTaskTitle,
    taskDescription,
    setTaskDescription,
    taskType,
    taskAssignee,
    taskDueDate,
    setTaskDueDate,
    setShowEventForm,
    eventTitle,
    setEventTitle,
    eventDate,
    eventType,
    eventDescription,
    setEventDescription,
    eventMember,
    setEventMember,
    eventRecurring,
    setEventRecurring,
    eventDateSystem,
    setEventDateSystem,
    eventMasa,
    eventPaksha,
    eventTithi,
    eventMonthSystem,
    eventMasaIsAdhika,
    editingEventId,
    setEditingEventId,
    familyMemberById,
    patchSnapshot,
    runMutation,
  });

  const {
    handleSaveFamilyMemberFromModal,
    beginEditFamilyMember,
    beginEditEvent,
    beginEditLineage,
    saveLineage,
    copyLineageForSankalpa,
    openPlaceInTirtha,
    removeFamilyRecord,
    removeFamilyEvent,
    addSearchResultToYatra,
    setYatraStatus,
    removeYatraPlace,
    leaveFamilyCircle,
    manageKulMember,
  } = useKulRecordActions({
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
  });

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
          <KulSetupCards
            isDark={isDark}
            theme={theme}
            working={working}
            newKulName={newKulName}
            setNewKulName={setNewKulName}
            newKulEmoji={newKulEmoji}
            setNewKulEmoji={setNewKulEmoji}
            inviteCode={inviteCode}
            setInviteCode={setInviteCode}
            handleCreateKul={handleCreateKul}
            handleJoinKul={handleJoinKul}
          />
        ) : null}

        {identity.kind === "authenticated" && kul && snapshot ? (
          <>
            <KulHeaderCard
              theme={theme}
              snapshot={snapshot}
              setShowInviteModal={setShowInviteModal}
              working={working}
              isEditingKulName={isEditingKulName}
              setIsEditingKulName={setIsEditingKulName}
              editedKulName={editedKulName}
              setEditedKulName={setEditedKulName}
              setShowKutumbInfo={setShowKutumbInfo}
              kul={kul}
              handleSaveKulName={handleSaveKulName}
            />

            {/* Sacred Card-Style Section Menu */}
            <KulSectionTabs
              theme={theme}
              activeSection={activeSection}
              setActiveSection={setActiveSection}
            />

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
        <KulInfoModal
          isDark={isDark}
          theme={theme}
          showKutumbInfo={showKutumbInfo}
          setShowKutumbInfo={setShowKutumbInfo}
        />
      ) : null}
    </Screen>
  );
}

