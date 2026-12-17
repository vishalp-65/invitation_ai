import type { NotificationChannel, NotificationType } from '@cardai/shared';

export type Locale = 'en' | 'hi';
/** The admin-written message, shared by campaigns and automations. */
export interface MessageDraft {
  type: NotificationType;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  couponCode: string;
  heroImageUrl: string;
  /** Optional Hindi version (empty = Hindi readers get the English text). */
  hi: HindiDraft;
  channel: NotificationChannel;
  /** WhatsApp message; empty = built from the heading, body and button. */
  whatsappText: string;
}

export interface HindiDraft {
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  whatsappText: string;
}

export const EMPTY_HI: HindiDraft = { subject: '', preheader: '', heading: '', body: '', ctaLabel: '', whatsappText: '' };
export const hasHindi = (h: HindiDraft) => !!(h.subject.trim() || h.heading.trim() || h.body.trim());

export const EMPTY_MESSAGE: MessageDraft = {
  type: 'offer',
  subject: '',
  preheader: '',
  heading: '',
  body: '',
  ctaLabel: 'Browse designs',
  ctaUrl: '/templates',
  couponCode: '',
  heroImageUrl: '',
  hi: EMPTY_HI,
  channel: 'email',
  whatsappText: '',
};

/** API body for the message part (empty strings become null). */
export function messageJson(d: MessageDraft) {
  return {
    type: d.type,
    subject: d.subject,
    preheader: d.preheader || null,
    heading: d.heading,
    body: d.body,
    ctaLabel: d.ctaLabel || null,
    ctaUrl: d.ctaLabel ? d.ctaUrl || null : null,
    couponCode: d.type === 'offer' ? d.couponCode || null : null,
    heroImageUrl: d.heroImageUrl || null,
    hi: hasHindi(d.hi)
      ? { subject: d.hi.subject, preheader: d.hi.preheader || null, heading: d.hi.heading, body: d.hi.body, ctaLabel: d.hi.ctaLabel || null, whatsappText: d.hi.whatsappText.trim() || null }
      : null,
    channel: d.channel,
    whatsappText: d.whatsappText.trim() || null,
  };
}

export function messageFrom(m: {
  type: NotificationType;
  subject: string;
  preheader: string | null;
  heading: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  couponCode: string | null;
  heroImageUrl: string | null;
  hi?: { subject: string; preheader: string | null; heading: string; body: string; ctaLabel: string | null; whatsappText?: string | null } | null;
  channel?: NotificationChannel;
  whatsappText?: string | null;
}): MessageDraft {
  return {
    type: m.type,
    subject: m.subject,
    preheader: m.preheader ?? '',
    heading: m.heading,
    body: m.body,
    ctaLabel: m.ctaLabel ?? '',
    ctaUrl: m.ctaUrl ?? '',
    couponCode: m.couponCode ?? '',
    heroImageUrl: m.heroImageUrl ?? '',
    hi: m.hi
      ? { subject: m.hi.subject, preheader: m.hi.preheader ?? '', heading: m.hi.heading, body: m.hi.body, ctaLabel: m.hi.ctaLabel ?? '', whatsappText: m.hi.whatsappText ?? '' }
      : EMPTY_HI,
    channel: m.channel ?? 'email',
    whatsappText: m.whatsappText ?? '',
  };
}

const hindiComplete = (h: HindiDraft) => h.subject.trim().length >= 3 && h.heading.trim().length >= 2 && h.body.trim().length >= 10;

export const messageValid = (d: MessageDraft) =>
  d.subject.trim().length >= 3 &&
  d.heading.trim().length >= 2 &&
  d.body.trim().length >= 10 &&
  !d.ctaLabel === !d.ctaUrl &&
  (!hasHindi(d.hi) || hindiComplete(d.hi));

/** Hindi version started but not finished: it would be dropped on save. */
export const hindiIncomplete = (d: MessageDraft) => hasHindi(d.hi) && !hindiComplete(d.hi);
