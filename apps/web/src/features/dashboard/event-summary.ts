import { LANGUAGES } from '@cardai/shared';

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

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days from today to the event (negative once it has passed). */
export const daysUntil = (iso: string) =>
  Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / DAY);

export const countdown = (iso: string) => {
  const d = daysUntil(iso);
  if (d < 0) return 'Done';
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  return `In ${d} days`;
};

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const langName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;

export const siteUrl = (slug: string) =>
  `${typeof window === 'undefined' ? '' : window.location.origin}/i/${slug}`;

export const isUpcoming = (e: EventSummary) => !!e.firstStartsAt && daysUntil(e.firstStartsAt) >= 0;

export const whatsappShare = (e: EventSummary) =>
  `https://wa.me/?text=${encodeURIComponent(`${e.title}\n${siteUrl(e.slug)}`)}`;
