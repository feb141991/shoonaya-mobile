import type { ObservanceSeries } from './observance-series-contract.generated';

/** The backend's `SourceReference` (packages/dharma-rules/src/conditions/types.ts), as the calendar routes send it. */
export interface SourceReference {
  id?: string;
  sourceName: string;
  textName?: string | null;
  publisher?: string | null;
  edition?: string | null;
  pageOrSection?: string | null;
  /** 1 (highest) to 6. */
  tier: number;
  tradition?: string | null;
  region?: string | null;
  scholarNotes?: string | null;
  copyrightStatus?: string | null;
  usagePermitted?: string | null;
  url?: string | null;
  /** Present on published rows, not in the backend interface. */
  confidence?: string | null;
}

export interface EvaluationReason {
  code: string;
  text: string;
  details?: Record<string, unknown>;
}

export interface ObservanceAlternative {
  variantKey?: string | null;
  profile: {
    calendar: string;
    tradition: string;
  };
  civilDate: string | null;
  monthLabel?: string | null;
  note?: string | null;
}

export interface ClientObservanceResult {
  // Backward compatibility
  date: string;
  slug: string;
  display_name: string;
  emoji: string;
  kind: 'major' | 'vrat' | 'regional';
  tradition: 'hindu' | 'sikh' | 'buddhist' | 'jain' | 'all';
  route_kind: string | null;
  route_slug: string | null;
  description: string;

  // ObservanceResult contract
  id?: string | null;
  festivalId: string;
  variantKey?: string | null;
  status: 'resolved' | 'ambiguous' | 'unresolved' | 'under_review';
  civilDate: string | null;
  /** Candidate dates may be disclosed for review, but never treated as confirmed. */
  candidateDates: string[];
  /** Used only to place a review item in a day/month response; never a confirmed date. */
  reviewPlacementDate: string | null;
  vedicDay?: { start: string; end: string } | null;
  windows?: {
    observance?: { start: string; end: string } | null;
    puja?: { start: string; end: string; name?: string } | null;
    paran?: { start: string; end: string } | null;
  } | null;
  location: {
    label: string;
    lat: number;
    lon: number;
    tz: string;
  };
  profile: {
    calendar: string;
    tradition: string;
  };
  versions: {
    panchangaCore: string;
    calendarProfile: string;
    ruleEngine: string;
    rule: string;
  };
  reasons: EvaluationReason[];
  monthLabel?: {
    monthName: string;
    monthSystem: 'amanta' | 'purnimanta';
    formattedLabel: string;
    isDivergentFromRuleDefault: boolean;
  } | null;
  alternatives: ObservanceAlternative[];
  confidence: 'high' | 'medium' | 'low';
  diagnostics: string[];
  sourceRefs: SourceReference[];
  reviewStatus: string;
  isPrimary: boolean;
}

export interface UpcomingCalendarResponse {
  from: string;
  to: string;
  observances: ClientObservanceResult[];
  /** Optional for backward compatibility with backend versions before contract 1.0.0. */
  series?: ObservanceSeries[];
}
