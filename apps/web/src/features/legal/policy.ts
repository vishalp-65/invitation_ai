import { BRAND } from '@cardai/shared';

/**
 * Business choices the legal pages state. Change them here, not in the page copy.
 * `legalName` and `address` are left empty until the business details are confirmed: empty
 * fields are simply not shown (never a placeholder on a live page).
 */
export const POLICY = {
  /** Registered business name, if different from the brand (e.g. "Noyta Technologies Pvt Ltd"). */
  legalName: '' as string,
  /** Registered address, one line. */
  address: '' as string,
  /** Grievance Officer name (IT Rules 2021 / DPDP Act). Email is always shown. */
  grievanceOfficer: '' as string,
  email: BRAND.supportEmail,
  /** How many days after payment a refund can be asked for (when the event has not happened yet). */
  refundWindowDays: 7,
  /** How long a refund takes to reach the original payment method once approved. */
  refundProcessing: '5–7 business days',
  /** Grievance handling times. */
  acknowledgeWithin: '24 hours',
  resolveWithin: '15 days',
  /** Analytics events older than this are deleted (ANALYTICS_RETENTION_MONTHS in the API). */
  analyticsMonths: 13,
  updated: '2026-11-29',
} as const;

/** "Noyta" or "Noyta (Legal Name)", for the opening line of each policy. */
export const operatorName = () => (POLICY.legalName ? `${BRAND.name} (${POLICY.legalName})` : BRAND.name);
