// The family tree's "Date of Birth" and "Anniversary" are not stored on the person: each is an entry in "Family dates"
// linked to them. The form shows that entry and changes it; a new one is made only when there is none
// (AGENTS.md section 59).

import { parseDateOnly } from '@/lib/dateOnly';
import type { KulEvent, KulEventInput, KulFamilyMember } from '@/lib/kul';

export type TreeDateKind = 'birthday' | 'anniversary';

export type TreeDateWrite = { kind: TreeDateKind; eventId?: string; input: KulEventInput };

const autoTitle = (kind: TreeDateKind, name: string) => `${name}'s ${kind === 'birthday' ? 'Birthday' : 'Anniversary'}`;
const autoDescription = (kind: TreeDateKind, name: string) =>
  `${name}'s ${kind === 'birthday' ? 'Date of Birth' : 'Wedding Anniversary'}`;

// A date kept by lunar tithi is its own entry: the form's calendar cannot show it and never changes it.
const isCivil = (event: KulEvent, kind: TreeDateKind, memberId: string) =>
  event.event_type === kind && event.date_system === 'gregorian' && event.member_id === memberId;

/** The birthday and anniversary already saved for a person. A couple shares one anniversary. */
export function savedTreeDates(
  events: KulEvent[],
  person: Pick<KulFamilyMember, 'id' | 'spouse_id'>,
  members: KulFamilyMember[],
): Record<TreeDateKind, KulEvent | null> {
  const first = (kind: TreeDateKind, memberIds: string[]) => {
    for (const memberId of memberIds) {
      const match = events.find((event) => isCivil(event, kind, memberId));
      if (match) return match;
    }
    return null;
  };
  const partners = [
    ...(person.spouse_id ? [person.spouse_id] : []),
    ...members.filter((member) => member.spouse_id === person.id).map((member) => member.id),
  ];
  return { birthday: first('birthday', [person.id]), anniversary: first('anniversary', [person.id, ...partners]) };
}

/** What has to be written to "Family dates" after a person is added or edited in the tree. */
export function planTreeDateWrites(options: {
  events: KulEvent[];
  members: KulFamilyMember[];
  /** The person as the form opened them; null when adding someone. */
  before: KulFamilyMember | null;
  memberId: string;
  name: string;
  spouseId: string | null;
  dateOfBirth?: string | null;
  anniversaryDate?: string | null;
}): TreeDateWrite[] {
  const { events, members, before, memberId, name, spouseId } = options;
  const shown = before ? savedTreeDates(events, before, members) : null;
  const partnerChanged = spouseId !== (before?.spouse_id ?? null);
  const writes: TreeDateWrite[] = [];

  for (const [kind, date] of [
    ['birthday', options.dateOfBirth],
    ['anniversary', options.anniversaryDate],
  ] as const) {
    if (!date || !parseDateOnly(date)) continue;
    let existing = shown?.[kind] ?? null;

    // A former partner's entry stays theirs.
    if (existing && partnerChanged && existing.member_id !== memberId && existing.member_id !== spouseId) {
      if (existing.event_date === date) continue;
      existing = null;
    }

    if (!existing) {
      // A newly linked partner's entry may already hold this day. It was not on screen, so it is never overwritten.
      if (kind === 'anniversary' && spouseId && events.some((event) => isCivil(event, kind, spouseId) && event.event_date === date)) continue;
      writes.push({
        kind,
        input: {
          title: autoTitle(kind, name), eventType: kind, description: autoDescription(kind, name), memberId,
          dateSystem: 'gregorian', eventDate: date, recurring: true,
        },
      });
      continue;
    }

    const oldName = existing.member_id === memberId && before && before.name !== name ? before.name : null;
    const renamed = oldName !== null && existing.title === autoTitle(kind, oldName);
    const moved = existing.event_date !== date;
    if (!moved && !renamed) continue;
    writes.push({
      kind,
      eventId: existing.id,
      input: {
        title: renamed ? autoTitle(kind, name) : existing.title,
        eventType: kind,
        description: renamed && oldName !== null && existing.description === autoDescription(kind, oldName)
          ? autoDescription(kind, name)
          : existing.description ?? undefined,
        memberId: existing.member_id ?? memberId,
        dateSystem: 'gregorian',
        eventDate: date,
        recurring: moved ? true : existing.recurring,
      },
    });
  }
  return writes;
}
