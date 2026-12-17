import { DEFAULT_TIME_ZONE, LANGUAGES, wallDaysUntil } from '@cardai/shared';

interface Replies {
  yes: number;
  maybe: number;
  no: number;
  waiting: number;
}

export interface EventSummary {
  id: string;
  slug: string;
  title: string;
  type: string;
  status: 'draft' | 'published' | 'archived';
  templateId: string;
  language: string;
  viewCount: number;
  updatedAt: string;
  firstStartsAt: string | null;
  /** Where the event is: its dates are shown there, whatever the host's phone is set to. */
  timezone?: string;
  guestCount: number;
  /** Listed guests who opened their link. Missing while an older API is still running. */
  openedCount?: number;
  /** People coming: each guest once, at their largest headcount. */
  comingCount: number;
  /** Guests by answer, and listed guests still to reply. */
  replies?: Replies;
  /** Replies from the family review link. */
  familyReplies?: number;
  /** A co-host's view of someone else's invitation (only the owner can delete). */
  shared: boolean;
  paid: boolean;
}

/** Whole days from today to the event (negative once it has passed). */
export const daysUntil = (iso: string, timezone = DEFAULT_TIME_ZONE) => wallDaysUntil(iso, timezone);

/** A date in the host's language, always with 0-9 digits. */
export const shownDate = (iso: string, locale: string, options: Intl.DateTimeFormatOptions, timezone = DEFAULT_TIME_ZONE) =>
  new Date(iso).toLocaleDateString(`${locale}-IN-u-nu-latn`, { ...options, timeZone: timezone });

export const longDate = (iso: string, locale: string, timezone?: string) =>
  shownDate(iso, locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }, timezone);

export const langName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;

export const siteUrl = (slug: string) =>
  `${typeof window === 'undefined' ? '' : window.location.origin}/i/${slug}`;

export const isUpcoming = (e: EventSummary) => !!e.firstStartsAt && daysUntil(e.firstStartsAt, e.timezone) >= 0;

export const whatsappShare = (e: EventSummary) =>
  `https://wa.me/?text=${encodeURIComponent(`${e.title}\n${siteUrl(e.slug)}`)}`;
