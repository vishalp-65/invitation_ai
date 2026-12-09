import { BRAND } from '@cardai/shared';

/**
 * A quiet credit at the end of every invitation message sent on WhatsApp / SMS, free and paid.
 * Kept after the invitation's own link so WhatsApp still previews the invitation, not Noyta.
 * White-label invitations (Site Royale, sold as "no branding") get no credit: pass the event's features.
 */
export function withCredit(text: string, features: readonly string[] = []): string {
  if (features.includes('website_royale')) return text;
  return `${text}\n\nvia ${BRAND.domain}`;
}
