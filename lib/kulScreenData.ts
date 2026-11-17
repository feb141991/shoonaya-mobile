// Moved verbatim from app/kul.tsx (file-size split, AGENTS.md section 32). Pure data and formatting helpers; no behaviour change.

import { type KulTaskType, type KulEventType } from "@/lib/kul";

export const EMOJIS = ["🏡", "🪔", "🌿", "🕉️", "🪷", "🙏"];

export const TASK_TYPES: Array<{ id: KulTaskType; label: string }> = [
  { id: "read", label: "Read" },
  { id: "recite", label: "Recite" },
  { id: "practice", label: "Practice" },
  { id: "memorise", label: "Memorise" },
];

export const EVENT_TYPES: Array<{ id: KulEventType; label: string }> = [
  { id: "birthday", label: "Birthday" },
  { id: "anniversary", label: "Anniversary" },
  { id: "death_anniversary", label: "Remembrance" },
  { id: "puja", label: "Puja" },
  { id: "satsang", label: "Satsang" },
  { id: "custom", label: "Other" },
];

export const MASA_NAMES = ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwin", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna"];

export const TITHI_NAMES = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima / Amavasya"];

export function localIsoDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function formatDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function personLabel(
  profile:
    { full_name: string | null; username: string | null } | null | undefined,
) {
  return (
    profile?.full_name?.trim() ||
    (profile?.username ? `@${profile.username}` : "Family member")
  );
}

export function taskRouteLabel(taskType: KulTaskType) {
  if (taskType === "read") return "Open Pathshala";
  if (taskType === "practice") return "Open Japa";
  return "Open Shloka";
}
