// One list of short explanations for terms a person meets on a screen: what Tithi or Rahu Kaal means, in a line or two.
// Screens show them through `InfoHint` (components/ui/InfoHint.tsx), or inline as the Panchang rows do, and never keep a
// private copy, so the same word is explained the same way wherever it appears (AGENTS.md sections 1 and 3).
//
// The ten Panchang explanations were moved here verbatim from lib/panchangInfoText.ts on 2026-12-31 (that file moved
// verbatim from app/panchang.tsx on 2026-11-26). Nothing was reworded.
//
// A new entry is content, not decoration. It states what a term means in a tradition, so it needs the same care as any
// other spiritual text (section 3): a source actually read, the tradition it holds for, and for Hindi and Punjabi a native
// reviewer (section 27). English only until then. A term with no reviewed text gets no hint, never a generic sentence.
// Terms still waiting for reviewed text (found 2026-12-31): Lagna, Dasha, Ayanamsha and Timing Confidence on Kundali;
// Gotra, Pravara, Kuldevi and Kuldevta in Kutumb; Seva score, karma and shields in My Progress; Sankalpa, Nitya Karma,
// Ashrama and Japa round.

export type GlossaryEntry = {
  /** The word as a person reads it on screen, and as the hint's title. */
  term: string;
  /** One or two sentences, English. */
  text: string;
};

export const GLOSSARY = {
  tithi: {
    term: 'Tithi',
    text: 'Lunar day (1–30). Each tithi has a presiding deity and governs which activities are auspicious.',
  },
  nakshatra: {
    term: 'Nakshatra',
    text: "Moon's mansion in 1 of 27 star-clusters. Your moon nakshatra shapes emotion, instinct, and timing.",
  },
  yoga: {
    term: 'Yoga',
    text: 'Sun + Moon combined longitude across 27 yogas. Indicates the overall quality and nature of the day.',
  },
  karana: {
    term: 'Karana',
    text: 'Half of a tithi — the moon moves 6° per karana. Governs the finer timing within each tithi for rituals.',
  },
  vara: {
    term: 'Vara',
    text: 'Vedic day of the week. Each day has a ruling planet and presiding deity who blesses related acts.',
  },
  sunrise: {
    term: 'Sunrise',
    text: 'Calculated for your location. Brahma Muhurta starts 96 minutes before sunrise — the ideal waking time.',
  },
  sunset: {
    term: 'Sunset',
    text: 'Sandhya kaal — ideal for evening prayers, japa, and quiet reflection as day meets night.',
  },
  brahmaMuhurta: {
    term: 'Brahma Muhurta',
    text: 'The sacred pre-dawn window — 96 to 48 minutes before sunrise. The best time for meditation, japa, and pranayama.',
  },
  rahuKaal: {
    term: 'Rahu Kaal',
    text: 'A 90-min daily window ruled by Rahu (shadow planet). Avoid starting new ventures or auspicious acts.',
  },
  abhijitMuhurat: {
    term: 'Abhijit Muhurat',
    text: 'The most auspicious ~48-min window around solar noon. Ideal for important new beginnings.',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryId = keyof typeof GLOSSARY;

/**
 * The explanation for a term as a screen names it ("Rahu Kaal"), or null when there is none. Panchang's rows and the Solar
 * Day screen look terms up by the name they draw; a name with no entry shows no explanation rather than a guess.
 */
export function glossaryTextForTerm(term: string): string | null {
  for (const id of Object.keys(GLOSSARY) as GlossaryId[]) {
    if (GLOSSARY[id].term === term) return GLOSSARY[id].text;
  }
  return null;
}
