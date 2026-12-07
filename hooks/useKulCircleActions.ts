// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The Kutumb screen's create, rename, join, message, task and event-add handlers. State stays in the screen and arrives as parameters; no behaviour change.

import { Alert } from "react-native";
import {
  createKul,
  updateKulName,
  joinKul,
  sendKulMessage,
  assignKulTask,
  saveKulEvent,
  type KulTaskType,
  type KulEventType,
  type KulPaksha,
  type KulMonthSystem,
  type KulSnapshot,
  type KulFamilyMember,
} from "@/lib/kul";
import { type Dispatch, type SetStateAction } from "react";

export interface UseKulCircleActionsProps {
  newKulName: string;
  setNewKulName: Dispatch<SetStateAction<string>>;
  newKulEmoji: string;
  setIsEditingKulName: Dispatch<SetStateAction<boolean>>;
  editedKulName: string;
  inviteCode: string;
  setInviteCode: Dispatch<SetStateAction<string>>;
  messageDraft: string;
  setMessageDraft: Dispatch<SetStateAction<string>>;
  setShowTaskForm: Dispatch<SetStateAction<boolean>>;
  taskTitle: string;
  setTaskTitle: Dispatch<SetStateAction<string>>;
  taskDescription: string;
  setTaskDescription: Dispatch<SetStateAction<string>>;
  taskType: KulTaskType;
  taskAssignee: string;
  taskDueDate: string;
  setTaskDueDate: Dispatch<SetStateAction<string>>;
  setShowEventForm: Dispatch<SetStateAction<boolean>>;
  eventTitle: string;
  setEventTitle: Dispatch<SetStateAction<string>>;
  eventDate: string;
  eventType: KulEventType;
  eventDescription: string;
  setEventDescription: Dispatch<SetStateAction<string>>;
  eventMember: string;
  setEventMember: Dispatch<SetStateAction<string>>;
  eventRecurring: boolean;
  setEventRecurring: Dispatch<SetStateAction<boolean>>;
  eventDateSystem: "gregorian" | "tithi";
  setEventDateSystem: Dispatch<SetStateAction<"gregorian" | "tithi">>;
  eventMasa: number;
  eventPaksha: KulPaksha;
  eventTithi: number;
  eventMonthSystem: KulMonthSystem;
  eventMasaIsAdhika: boolean;
  editingEventId: string | null;
  setEditingEventId: Dispatch<SetStateAction<string | null>>;
  familyMemberById: Map<string, KulFamilyMember>;
  patchSnapshot: (update: (current: KulSnapshot) => KulSnapshot) => void;
  runMutation: <T>(operation: (userId: string) => Promise<T>, options?: { apply?: (result: T) => void; reload?: boolean; successMessage?: string; }) => Promise<boolean>;
}

export function useKulCircleActions({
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
}: UseKulCircleActionsProps) {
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

  return {
    handleCreateKul,
    handleSaveKulName,
    handleJoinKul,
    handleSendMessage,
    handleAssignTask,
    handleAddEvent,
  };
}
