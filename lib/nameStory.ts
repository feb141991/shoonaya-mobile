// The name story a person is shown at the end of onboarding: the shape the server returns, and what is asked of it.

export type NameStory = {
  sacred_meaning?: string | null;
  name_story?: string | null;
  inner_quality?: string | null;
  life_blessing?: string | null;
  practice_suggestion?: string | null;
  name_mantra?: string | null;
  scripture_original?: string | null;
  scripture_translation?: string | null;
  scripture_source?: string | null;
  share_slug?: string | null;
};

export function normalizeFirstName(value: string) {
  return value.trim().split(/\s+/)[0] ?? '';
}

export function nameStoryTradition(value: string) {
  if (value === 'hindu' || value === 'sikh' || value === 'buddhist' || value === 'jain') return value;
  return 'all';
}
