/** Periods the admin reports can be shown for. Kept out of the schemas so pages can read it without the validator. */
export const ANALYTICS_RANGES = ['7d', '30d', '90d', '1y'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

/** Periods a host can look at on their own invitation, in days. */
export const INSIGHT_DAYS = [7, 30, 90] as const;
export type InsightDays = (typeof INSIGHT_DAYS)[number];

/** A host's numbers for one invitation (`GET /events/:id/insights`). Days are India time. */
export interface EventInsightsDto {
  days: InsightDays;
  /** Since the invitation was made. */
  allTime: { opens: number; people: number };
  /** This period, and the same number of days before it (null when the invitation is newer than that). */
  period: { opens: number; people: number; personalOpens: number; phoneOpens: number };
  previous: { opens: number; people: number } | null;
  /** Every day of the period, oldest first, quiet days included. `people` = first-time visitors. */
  series: Array<{ day: string; opens: number; people: number }>;
  guests: { invited: number; sent: number; opened: number; replied: number };
  /** One answer per person across all functions, the best one counting. `headcount` = people coming. */
  replies: { yes: number; maybe: number; no: number; headcount: number };
  wishes: number;
  /** Guests whose personal link was opened most recently. */
  recent: Array<{ id: string; name: string; at: string; opens: number; reply: 'yes' | 'maybe' | 'no' | null }>;
}
