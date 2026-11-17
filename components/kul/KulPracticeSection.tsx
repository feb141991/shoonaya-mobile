// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The hub's Practice (Sadhana) section: family tasks; no behaviour change.

import { Card } from "@/components/ui/Card";
import { SectionHeading, Field, Choice, ActionButton } from "@/components/kul/KulFormParts";
import { Text, View, Alert } from "react-native";
import { TYPE, themeColor } from "@/lib/constants";
import { TASK_TYPES, personLabel } from "@/lib/kulScreenData";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { formatLocalDateOnly } from "@/lib/dateOnly";
import { TaskRow } from "@/components/kul/KulRows";
import { getKulTaskHref, completeKulTask, type KulSnapshot, type KulTaskType } from "@/lib/kul";
import { EmptyState } from "@/components/ui/EmptyState";
import { useRouter } from "expo-router";
import { type Dispatch, type SetStateAction } from "react";

export interface KulPracticeSectionProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  router: ReturnType<typeof useRouter>;
  snapshot: KulSnapshot;
  working: boolean;
  showTaskForm: boolean;
  setShowTaskForm: Dispatch<SetStateAction<boolean>>;
  taskTitle: string;
  setTaskTitle: Dispatch<SetStateAction<string>>;
  taskDescription: string;
  setTaskDescription: Dispatch<SetStateAction<string>>;
  taskType: KulTaskType;
  setTaskType: Dispatch<SetStateAction<KulTaskType>>;
  taskAssignee: string;
  setTaskAssignee: Dispatch<SetStateAction<string>>;
  taskDueDate: string;
  setTaskDueDate: Dispatch<SetStateAction<string>>;
  currentUserId: string | null;
  memberNameById: Map<string, string>;
  patchSnapshot: (update: (current: KulSnapshot) => KulSnapshot) => void;
  runMutation: <T>(operation: (userId: string) => Promise<T>, options?: { apply?: (result: T) => void; reload?: boolean; successMessage?: string; }) => Promise<boolean>;
  handleAssignTask: () => Promise<void>;
}

export function KulPracticeSection({
  isDark,
  theme,
  router,
  snapshot,
  working,
  showTaskForm,
  setShowTaskForm,
  taskTitle,
  setTaskTitle,
  taskDescription,
  setTaskDescription,
  taskType,
  setTaskType,
  taskAssignee,
  setTaskAssignee,
  taskDueDate,
  setTaskDueDate,
  currentUserId,
  memberNameById,
  patchSnapshot,
  runMutation,
  handleAssignTask,
}: KulPracticeSectionProps) {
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
          title="Family practice"
          theme={theme}
          action={
            snapshot.role === "guardian"
              ? showTaskForm
                ? "Close"
                : "Assign task"
              : undefined
          }
          onAction={
            snapshot.role === "guardian"
              ? () => setShowTaskForm((value) => !value)
              : undefined
          }
        />
        <Text style={{ ...TYPE.body, color: theme.dim }}>
          Tasks are invitations to practice together. Completing one
          opens the matching Native practice.
        </Text>
        {showTaskForm && snapshot.role === "guardian" ? (
          <View style={{ gap: 10 }}>
            <Field
              accessibilityLabel="Practice task title"
              value={taskTitle}
              onChangeText={setTaskTitle}
              placeholder="A small practice intention"
              theme={theme}
              maxLength={100}
            />
            <Field
              accessibilityLabel="Practice task description"
              value={taskDescription}
              onChangeText={setTaskDescription}
              placeholder="Optional details"
              theme={theme}
              maxLength={500}
              multiline
            />
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
            >
              {TASK_TYPES.map((item) => (
                <Choice
                  key={item.id}
                  label={item.label}
                  selected={taskType === item.id}
                  onPress={() => setTaskType(item.id)}
                  theme={theme}
                />
              ))}
            </View>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>
              Assign to
            </Text>
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
            >
              {snapshot.members.map((member) => (
                <Choice
                  key={member.userId}
                  label={personLabel(member.profile)}
                  selected={taskAssignee === member.userId}
                  onPress={() => setTaskAssignee(member.userId)}
                  theme={theme}
                />
              ))}
            </View>
            <DatePickerField
              value={taskDueDate}
              onChangeDate={setTaskDueDate}
              placeholder="Optional due date (YYYY-MM-DD)"
              modalTitle="Select Task Due Date"
              minDate={formatLocalDateOnly(new Date())}
            />
            <ActionButton
              label={working ? "Assigning…" : "Assign practice"}
              disabled={working}
              onPress={() => void handleAssignTask()}
              theme={theme}
              isDark={isDark}
            />
          </View>
        ) : null}
      </Card>

      {snapshot.tasks.length ? (
        <View style={{ gap: 10 }}>
          <Text style={{ ...TYPE.caption, color: theme.dim, paddingHorizontal: 4 }}>
            Family practices & intentions
          </Text>
          {snapshot.tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              assignee={
                memberNameById.get(task.assigned_to) ?? "Family member"
              }
              theme={theme}
              onOpen={() => router.push(getKulTaskHref(task.task_type))}
              onComplete={
                currentUserId &&
                (task.assigned_to === currentUserId ||
                  snapshot.role === "guardian") &&
                !task.completed
                  ? () =>
                      Alert.alert(
                        "Complete this practice?",
                        "Mark the family task as complete?",
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Complete",
                            onPress: () =>
                              void runMutation(
                                (userId) => completeKulTask(userId, task.id),
                                {
                                  reload: false,
                                  apply: (result) => patchSnapshot((current) => ({
                                    ...current,
                                    tasks: current.tasks.map((row) => row.id === result.id
                                      ? { ...row, completed: true, completed_at: result.completed_at ?? row.completed_at }
                                      : row),
                                  })),
                                },
                              ),
                          },
                        ],
                      )
                  : undefined
              }
              busy={working}
            />
          ))}
        </View>
      ) : (
        <EmptyState
          title="No family tasks yet"
          subtitle="A guardian can assign a practice intention for the family."
        />
      )}
    </>
  );
}
