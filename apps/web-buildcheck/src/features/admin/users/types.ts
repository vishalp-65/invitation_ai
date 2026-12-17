import type { UserRole } from '@cardai/shared';

export interface UserRow {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  disabledAt: string | null;
  google: boolean;
  events: number;
  orders: number;
  spentPaise: number;
  activeSeconds30: number;
  hasNote: boolean;
}

/** One person, as the side panel shows them. */
export interface UserDetail {
  user: Omit<UserRow, 'events' | 'orders' | 'spentPaise' | 'activeSeconds30' | 'hasNote'> & { note: string | null; marketingEmails: boolean; productEmails?: boolean; whatsappOffers?: boolean; whatsappUpdates?: boolean; locale: string };
  events: Array<{ id: string; title: string; type: string; templateId: string; status: string; slug: string; viewCount: number; suspendedAt: string | null; createdAt: string }>;
  orders: Array<{ id: string; productCode: string; amountPaise: number; status: string; couponCode: string | null; createdAt: string; paidAt: string | null }>;
  activity: Array<{ name: string; path: string | null; templateId: string | null; device: string | null; props: Record<string, unknown> | null; createdAt: string }>;
  spentPaise: number;
  time: { today: number; week: number; month: number; year: number; allTime: number; activeDays: number; activeDays30: number; pageViews: number };
  daily: Array<{ day: string; seconds: number }>;
}
