// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The task and message rows of the Kutumb screen; no behaviour change.

import { type KulTask, type KulMessage } from "@/lib/kul";
import { themeColor, RADII, COLORS, TYPE, FONTS, MIN_TOUCH_TARGET } from "@/lib/constants";
import { Card } from "@/components/ui/Card";
import { View, Text, ActivityIndicator } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { formatDate, taskRouteLabel } from "@/lib/kulScreenData";
import { PressableSurface } from "@/components/ui/PressableSurface";

export function TaskRow({
  task,
  assignee,
  theme,
  onOpen,
  onComplete,
  busy = false,
}: {
  task: KulTask;
  assignee: string;
  theme: ReturnType<typeof themeColor>;
  onOpen: () => void;
  onComplete?: () => void;
  busy?: boolean;
}) {
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: task.completed ? theme.cardSoft : theme.card,
        borderColor: task.completed ? theme.borderSoft : theme.border,
        padding: 14,
        gap: 12,
        borderRadius: RADII.md,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <Feather
          name={task.completed ? "check-circle" : "circle"}
          size={19}
          color={task.completed ? COLORS.success : theme.brand}
          style={{ marginTop: 2 }}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ ...TYPE.label, color: theme.text, fontFamily: FONTS.serifBold }}>{task.title}</Text>
          <Text style={{ ...TYPE.caption, color: theme.dim, marginTop: 2 }}>
            {task.task_type.toUpperCase()} · {assignee}
            {task.due_date ? ` · Due ${formatDate(task.due_date)}` : ""}
          </Text>
          {task.description ? (
            <Text style={{ ...TYPE.body, color: theme.dim, marginTop: 4 }}>
              {task.description}
            </Text>
          ) : null}
        </View>
        {task.completed ? (
          <View style={{ backgroundColor: theme.brandSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
            <Text style={{ ...TYPE.caption, color: COLORS.success, fontFamily: FONTS.sansSemiBold }}>Done</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <PressableSurface
          accessibilityLabel={taskRouteLabel(task.task_type)}
          onPress={onOpen}
          haptic="selection"
          style={{
            minHeight: MIN_TOUCH_TARGET,
            borderRadius: 13,
            paddingHorizontal: 12,
            backgroundColor: theme.brandSoft,
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
          }}
        >
          <Feather name="arrow-up-right" size={14} color={theme.brand} />
          <Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>
            {taskRouteLabel(task.task_type)}
          </Text>
        </PressableSurface>
        {onComplete && !task.completed ? (
          <PressableSurface
            accessibilityLabel="Mark family practice complete"
            disabled={busy}
            onPress={onComplete}
            haptic="selection"
            style={{
              minHeight: MIN_TOUCH_TARGET,
              borderRadius: 13,
              paddingHorizontal: 12,
              borderWidth: 1,
              borderColor: theme.border,
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              opacity: busy ? 0.5 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator size="small" color={theme.brand} />
            ) : (
              <Feather name="check" size={14} color={theme.brand} />
            )}
            <Text style={{ ...TYPE.caption, color: theme.text }}>Complete</Text>
          </PressableSurface>
        ) : null}
      </View>
    </Card>
  );
}

export function MessageRow({
  message,
  author,
  theme,
}: {
  message: KulMessage;
  author: string;
  theme: ReturnType<typeof themeColor>;
}) {
  const initial = author.trim().charAt(0).toUpperCase() || 'ॐ';
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.borderSoft,
        padding: 14,
        gap: 10,
        borderRadius: RADII.md,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9, flex: 1 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: FONTS.serifBold, fontSize: 14, color: theme.brand }}>{initial}</Text>
          </View>
          <Text
            style={{ ...TYPE.label, color: theme.text, flex: 1 }}
            numberOfLines={1}
          >
            {author}
          </Text>
        </View>
        <Text style={{ ...TYPE.caption, color: theme.dim }}>
          {new Date(message.created_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
        </Text>
      </View>
      <Text style={{ ...TYPE.body, color: theme.text, marginTop: 2, lineHeight: 21 }}>
        {message.content}
      </Text>
    </Card>
  );
}
