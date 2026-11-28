export type FastingType = 'nirjala' | 'phalahar' | 'sattvic' | 'ekbhukta' | 'partial' | 'none';

export interface VratData {
  id: string;
  emoji: string;
  name: string;
  nameLocal?: string;
  tagline: string;
  taglineLocal?: string;
  significance: string;
  significanceLocal?: string;
  practice: string;
  practiceLocal?: string;
  mantra: string;
  mantraLocal?: string;
  // ── Enriched fields ──────────────────────────────────────────────────────
  fastingType?: FastingType;
  fastingGuidance?: { tradition: string; scope: string; sourceUrl: string };
  breakFastTime?: string;      // e.g. "After moonrise" / "Next day sunrise"
  breakFastTimeLocal?: string;
  dos?: string[];
  dosLocal?: string[];
  donts?: string[];
  dontsLocal?: string[];
  pujaItems?: string[];
  pujaItemsLocal?: string[];
  kathaId?: string;            // links to katha-library.ts katha ID
  underReview?: boolean;       // true when narrative/editorial fields are withheld pending review
}

