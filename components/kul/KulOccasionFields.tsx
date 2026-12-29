import Feather from "@expo/vector-icons/Feather";
import { Text, View } from "react-native";

import { Choice } from "@/components/kul/KulFormParts";
import { PressableSurface } from "@/components/ui/PressableSurface";
import { MIN_TOUCH_TARGET, TYPE, type themeColor } from "@/lib/constants";

type Person = { id: string; name: string; role?: string | null; is_alive: boolean };

/** Optional "who is it for?" for a birthday or anniversary, so the reminder can leave the right people out. */
export function KulOccasionPerson({
  people,
  selectedId,
  onSelect,
  theme,
}: {
  people: Iterable<Person>;
  selectedId: string;
  onSelect: (id: string) => void;
  theme: ReturnType<typeof themeColor>;
}) {
  const living = Array.from(people).filter((person) => person.is_alive);
  return (
    <>
      <Text style={{ ...TYPE.label, color: theme.text }}>Who is it for? (optional)</Text>
      {living.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {living.map((person) => (
            <Choice
              key={person.id}
              label={`${person.name}${person.role ? ` · ${person.role}` : ""}`}
              selected={selectedId === person.id}
              onPress={() => onSelect(selectedId === person.id ? "" : person.id)}
              theme={theme}
            />
          ))}
        </View>
      ) : null}
      <Text style={{ ...TYPE.caption, color: theme.dim }}>
        {living.length > 0
          ? "Once someone is marked as passed away in your family tree, reminders for their dates stop."
          : "Add people to your family tree to say who a date is for."}
      </Text>
    </>
  );
}

/** Where each person turns the birthday and anniversary reminder on or off for themselves. */
export function KulOccasionReminderLink({
  onPress,
  theme,
}: {
  onPress: () => void;
  theme: ReturnType<typeof themeColor>;
}) {
  return (
    <PressableSurface
      onPress={onPress}
      accessibilityLabel="Birthday and anniversary reminders, open notification settings"
      style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 7 }}
    >
      <Feather name="bell" size={15} color={theme.brand} />
      <Text style={{ ...TYPE.caption, color: theme.brand, flex: 1 }}>
        Birthday and anniversary reminders: each person turns them on in Settings
      </Text>
      <Feather name="chevron-right" size={15} color={theme.brand} />
    </PressableSurface>
  );
}
