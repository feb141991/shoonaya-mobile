// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). The hub's Sabha (dialogue) section: family messages; no behaviour change.

import { Card } from "@/components/ui/Card";
import { SectionHeading, Field, ActionButton } from "@/components/kul/KulFormParts";
import { Text, View } from "react-native";
import { TYPE, themeColor } from "@/lib/constants";
import { MessageRow } from "@/components/kul/KulRows";
import { type KulSnapshot } from "@/lib/kul";
import { type Dispatch, type SetStateAction } from "react";

export interface KulSabhaSectionProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  snapshot: KulSnapshot;
  working: boolean;
  messageDraft: string;
  setMessageDraft: Dispatch<SetStateAction<string>>;
  memberNameById: Map<string, string>;
  handleSendMessage: () => Promise<void>;
}

export function KulSabhaSection({
  isDark,
  theme,
  snapshot,
  working,
  messageDraft,
  setMessageDraft,
  memberNameById,
  handleSendMessage,
}: KulSabhaSectionProps) {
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
        <SectionHeading title="Family Sabha" theme={theme} />
        <Text style={{ ...TYPE.body, color: theme.dim }}>
          A private sacred place for your family to share reflections,
          blessings, and updates.
        </Text>
        <Field
          accessibilityLabel="Write a family Sabha message"
          value={messageDraft}
          onChangeText={setMessageDraft}
          placeholder="Share something with your family…"
          theme={theme}
          multiline
          maxLength={500}
        />
        <ActionButton
          label={working ? "Sending…" : "Send to family"}
          icon="send"
          disabled={working || !messageDraft.trim()}
          onPress={() => void handleSendMessage()}
          theme={theme}
          isDark={isDark}
        />
      </Card>

      {snapshot.messages.length ? (
        <View style={{ gap: 10 }}>
          <Text style={{ ...TYPE.caption, color: theme.dim, paddingHorizontal: 4 }}>
            Recent family messages
          </Text>
          {snapshot.messages.map((message) => (
            <MessageRow
              key={message.id}
              message={message}
              author={
                memberNameById.get(message.sender_id) ?? "Family member"
              }
              theme={theme}
            />
          ))}
          {snapshot.messages.length >= 30 ? (
            <Text
              style={{
                ...TYPE.caption,
                color: theme.dim,
                textAlign: "center",
              }}
            >
              Showing the latest 30 messages.
            </Text>
          ) : null}
        </View>
      ) : (
        <Card
          tone="auto"
          style={{
            backgroundColor: theme.cardSoft,
            borderColor: theme.borderSoft,
            padding: 16,
            alignItems: "center",
          }}
        >
          <Text style={{ ...TYPE.body, color: theme.dim, textAlign: "center" }}>
            Start the first family conversation above.
          </Text>
        </Card>
      )}
    </>
  );
}
