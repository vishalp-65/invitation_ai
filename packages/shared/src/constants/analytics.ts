/** Periods the admin reports can be shown for. Kept out of the schemas so pages can read it without the validator. */
export const ANALYTICS_RANGES = ['7d', '30d', '90d', '1y'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];
