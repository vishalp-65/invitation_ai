/**
 * Admin email notifications: what kinds exist, who can get them and what automations can do.
 * Zod-free on purpose (see bundle rules): the admin UI imports these plain values.
 */

// ---------- Notification types ----------

/**
 * Which consent a type needs:
 * - `marketing`: offers and promos. Needs the offer opt-in, respects the frequency cap, carries a
 *   one-click unsubscribe, and goes out from the marketing sender.
 * - `updates`: product news and invitation reports. On by default, one-click unsubscribe.
 * - `service`: genuine service notices (outages, bug fixes that affected the person, policy
 *   changes). Sent to every reachable account; no opt-out, so use sparingly.
 */
export type NotificationConsent = 'marketing' | 'updates' | 'service';

export const NOTIFICATION_TYPES = [
  'offer',
  'update',
  'announcement',
  'newsletter',
  'tips',
  'survey',
  'invitation_report',
  'bug_report',
  'incident',
  'policy',
  'custom',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationTypeInfo {
  label: string;
  hint: string;
  consent: NotificationConsent;
  /** Small label above the heading, in both languages. */
  kicker: { en: string; hi: string };
  /** Colour of the kicker dot and callouts. */
  tone: 'accent' | 'info' | 'good' | 'warn' | 'bad';
}

export const NOTIFICATION_TYPE_INFO: Record<NotificationType, NotificationTypeInfo> = {
  offer: { label: 'Offer', hint: 'Sale, coupon or limited-time deal.', consent: 'marketing', kicker: { en: 'Offer', hi: 'ऑफ़र' }, tone: 'accent' },
  update: { label: 'Product update', hint: 'New feature or improvement people can use now.', consent: 'updates', kicker: { en: 'What’s new', hi: 'नया क्या है' }, tone: 'info' },
  announcement: { label: 'Announcement', hint: 'News about Noyta: new designs, launches, festivals.', consent: 'updates', kicker: { en: 'Announcement', hi: 'घोषणा' }, tone: 'info' },
  newsletter: { label: 'Newsletter', hint: 'Monthly roundup: trends, designs, stories.', consent: 'marketing', kicker: { en: 'Newsletter', hi: 'न्यूज़लेटर' }, tone: 'accent' },
  tips: { label: 'Tips & how-to', hint: 'Help people get more out of their invitations.', consent: 'marketing', kicker: { en: 'Tips', hi: 'सुझाव' }, tone: 'good' },
  survey: { label: 'Feedback / survey', hint: 'Ask for a review, rating or survey answer.', consent: 'marketing', kicker: { en: 'Your feedback', hi: 'आपकी राय' }, tone: 'accent' },
  invitation_report: {
    label: 'Invitation analytics',
    hint: 'Each host gets their own invitation stats: views, visitors, RSVPs, wishes.',
    consent: 'updates',
    kicker: { en: 'Your invitation report', hi: 'आपके निमंत्रण की रिपोर्ट' },
    tone: 'good',
  },
  bug_report: { label: 'Bug fix notice', hint: 'Tell affected people about a bug and what was fixed.', consent: 'service', kicker: { en: 'Service notice', hi: 'सेवा सूचना' }, tone: 'warn' },
  incident: { label: 'Incident / downtime', hint: 'Outage, delay or planned maintenance.', consent: 'service', kicker: { en: 'Service status', hi: 'सेवा की स्थिति' }, tone: 'bad' },
  policy: { label: 'Policy / terms change', hint: 'Privacy, terms or pricing changes people must know about.', consent: 'service', kicker: { en: 'Important update', hi: 'ज़रूरी सूचना' }, tone: 'warn' },
  custom: { label: 'Other', hint: 'Anything else. Treated as a product update (people can opt out).', consent: 'updates', kicker: { en: 'News', hi: 'समाचार' }, tone: 'info' },
};

export const notificationConsent = (type: string): NotificationConsent => NOTIFICATION_TYPE_INFO[type as NotificationType]?.consent ?? 'updates';

export const NOTIFICATION_CONSENT_LABELS: Record<NotificationConsent, string> = {
  marketing: 'Needs offer opt-in · frequency capped',
  updates: 'Product updates (on by default, can unsubscribe)',
  service: 'Service notice · every reachable account',
};

// ---------- Channels ----------

export const NOTIFICATION_CHANNELS = ['email', 'whatsapp', 'both', 'email_else_whatsapp'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_CHANNEL_INFO: Record<NotificationChannel, { label: string; hint: string }> = {
  email: { label: 'Email', hint: 'Email only.' },
  whatsapp: { label: 'WhatsApp', hint: 'WhatsApp only, to people with a verified number.' },
  both: { label: 'Email + WhatsApp', hint: 'Both, to everyone reachable on each.' },
  email_else_whatsapp: { label: 'Email, else WhatsApp', hint: 'Email where possible; WhatsApp only for people without an email address.' },
};

export const usesEmail = (c: NotificationChannel | null | undefined) => c !== 'whatsapp';
export const usesWhatsApp = (c: NotificationChannel | null | undefined) => !!c && c !== 'email';

/** WhatsApp template variables cannot hold line breaks; keep messages short for phones. */
export const WHATSAPP_TEXT_MAX = 900;

// ---------- Audiences ----------

export const AUDIENCE_SEGMENTS = [
  'all',
  'paid',
  'free',
  'active',
  'inactive',
  'new',
  'with_invitation',
  'no_invitation',
  'upcoming_event',
  'past_event',
  'designers',
  'admins',
  'emails',
] as const;
export type AudienceSegment = (typeof AUDIENCE_SEGMENTS)[number];

export const AUDIENCE_SEGMENT_INFO: Record<AudienceSegment, { label: string; hint: string; days?: { label: string; options: number[]; default: number } }> = {
  all: { label: 'All users', hint: 'Everyone who can receive this type of email.' },
  paid: { label: 'Paid customers', hint: 'Bought at least one plan or add-on.' },
  free: { label: 'Free users', hint: 'Never paid.' },
  active: { label: 'Active', hint: 'Used Noyta recently.', days: { label: 'Active in the last', options: [7, 30, 90], default: 7 } },
  inactive: { label: 'Inactive', hint: 'Not seen for a while.', days: { label: 'Not seen for', options: [7, 30, 90], default: 30 } },
  new: { label: 'New sign-ups', hint: 'Joined recently.', days: { label: 'Joined in the last', options: [7, 30, 90], default: 7 } },
  with_invitation: { label: 'Has an invitation', hint: 'Created at least one invitation.' },
  no_invitation: { label: 'No invitation yet', hint: 'Signed up but never created an invitation.' },
  upcoming_event: { label: 'Event coming up', hint: 'Host of an event in the next few days.', days: { label: 'Event within the next', options: [7, 14, 30], default: 14 } },
  past_event: { label: 'Event just happened', hint: 'Host of an event that ended recently.', days: { label: 'Event in the last', options: [7, 14, 30], default: 7 } },
  designers: { label: 'Marketplace designers', hint: 'Approved designers.' },
  admins: { label: 'Admins only', hint: 'Team members. Handy for a dry run.' },
  emails: { label: 'Specific people', hint: 'Paste email addresses (one per line).' },
};

export const AUDIENCE_LOCALES = ['any', 'en', 'hi'] as const;
export type AudienceLocale = (typeof AUDIENCE_LOCALES)[number];

export interface AudienceSpec {
  segment: AudienceSegment;
  /** For segments with a day window (active, inactive, new, upcoming_event, past_event). */
  days?: number | null;
  locale?: AudienceLocale;
  /** Segment `emails` only. */
  emails?: string[] | null;
}

/** Old campaign rows stored a single audience key; map them onto the new spec. */
export function legacyAudienceSpec(audience: string): AudienceSpec {
  switch (audience) {
    case 'never_paid':
      return { segment: 'free' };
    case 'inactive_30d':
      return { segment: 'inactive', days: 30 };
    default:
      return { segment: (AUDIENCE_SEGMENTS as readonly string[]).includes(audience) ? (audience as AudienceSegment) : 'all' };
  }
}

export function describeAudience(spec: AudienceSpec): string {
  const info = AUDIENCE_SEGMENT_INFO[spec.segment];
  let s = info?.label ?? spec.segment;
  if (info?.days && spec.days) s = `${s} · ${info.days.label.toLowerCase()} ${spec.days} days`;
  if (spec.segment === 'emails') s = `${spec.emails?.length ?? 0} specific ${spec.emails?.length === 1 ? 'person' : 'people'}`;
  if (spec.locale && spec.locale !== 'any') s += spec.locale === 'hi' ? ' · Hindi' : ' · English';
  return s;
}

// ---------- Automations ----------

export const AUTOMATION_TRIGGERS = ['recurring', 'signup', 'inactive', 'first_purchase', 'event_upcoming', 'event_finished'] as const;
export type AutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export const AUTOMATION_TRIGGER_INFO: Record<AutomationTrigger, { label: string; hint: string; days?: { label: string; min: number; max: number; default: number } }> = {
  recurring: { label: 'On a schedule', hint: 'Daily, weekly or monthly to an audience. Each person gets it once per period.' },
  signup: { label: 'After sign-up', hint: 'Onboarding: a set number of days after someone joins.', days: { label: 'Days after sign-up', min: 0, max: 60, default: 1 } },
  inactive: { label: 'Goes inactive', hint: 'When someone has not been seen for a number of days. Once per quiet spell.', days: { label: 'Days without a visit', min: 3, max: 180, default: 30 } },
  first_purchase: { label: 'After first purchase', hint: 'Thank-you or next-step email after the first paid order.', days: { label: 'Days after purchase', min: 0, max: 60, default: 2 } },
  event_upcoming: { label: 'Before their event', hint: 'Sent to the host before the event date, once per invitation.', days: { label: 'Days before the event', min: 1, max: 60, default: 7 } },
  event_finished: { label: 'After their event', hint: 'Thank-you, photo wall or review request, once per invitation.', days: { label: 'Days after the event', min: 0, max: 30, default: 1 } },
};

export const AUTOMATION_CADENCES = ['daily', 'weekly', 'monthly'] as const;
export type AutomationCadence = (typeof AUTOMATION_CADENCES)[number];

export interface AutomationTriggerConfig {
  /** Days for signup / inactive / first_purchase / event_* triggers. */
  days?: number | null;
  /** recurring only. */
  cadence?: AutomationCadence | null;
  /** Hour of day in IST (0–23) the automation starts sending. */
  hour?: number | null;
  /** weekly: 0 = Sunday … 6 = Saturday. */
  weekday?: number | null;
  /** monthly: 1–28. */
  monthday?: number | null;
  /** invitation_report: skip hosts whose invitations had no views or replies in the period. */
  skipQuiet?: boolean | null;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function describeTrigger(trigger: AutomationTrigger, c: AutomationTriggerConfig): string {
  const hour = c.hour ?? 10;
  const at = `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'} IST`;
  switch (trigger) {
    case 'recurring':
      return c.cadence === 'daily'
        ? `Every day at ${at}`
        : c.cadence === 'monthly'
          ? `Monthly on day ${c.monthday ?? 1} at ${at}`
          : `Every ${WEEKDAYS[c.weekday ?? 1]} at ${at}`;
    case 'signup':
      return c.days ? `${c.days} day${c.days === 1 ? '' : 's'} after sign-up` : 'Right after sign-up';
    case 'inactive':
      return `After ${c.days ?? 30} days without a visit`;
    case 'first_purchase':
      return c.days ? `${c.days} day${c.days === 1 ? '' : 's'} after first purchase` : 'Right after first purchase';
    case 'event_upcoming':
      return `${c.days ?? 7} day${c.days === 1 ? '' : 's'} before the event`;
    case 'event_finished':
      return c.days ? `${c.days} day${c.days === 1 ? '' : 's'} after the event` : 'The day the event ends';
  }
}

// ---------- Personalisation ----------

/** `{{name}}` placeholders the composer offers. `{{firstName|there}}` sets a fallback. */
export const MAIL_VARIABLES = [
  { key: 'firstName', label: 'First name', sample: 'Priya' },
  { key: 'name', label: 'Full name', sample: 'Priya Sharma' },
  { key: 'email', label: 'Email', sample: 'priya@example.com' },
  { key: 'plan', label: 'Plan (Free / Paid)', sample: 'Paid' },
  { key: 'invitationCount', label: 'Number of invitations', sample: '2' },
  { key: 'latestInvitation', label: 'Latest invitation title', sample: 'Priya weds Arjun' },
  { key: 'eventTitle', label: 'Event title (event automations)', sample: 'Priya weds Arjun' },
  { key: 'eventDate', label: 'Event date (event automations)', sample: '14 Feb 2027' },
  { key: 'daysToEvent', label: 'Days to the event', sample: '7' },
  { key: 'eventLink', label: 'Invitation dashboard link', sample: 'https://noyta.in/dashboard/events/…' },
  { key: 'appUrl', label: 'Site link', sample: 'https://noyta.in' },
  { key: 'views', label: 'Views this period (reports)', sample: '184' },
  { key: 'coming', label: 'Guests coming (reports)', sample: '64' },
  { key: 'yetToReply', label: 'Yet to reply (reports)', sample: '36' },
  { key: 'wishes', label: 'New wishes (reports)', sample: '23' },
] as const;
export type MailVariable = (typeof MAIL_VARIABLES)[number]['key'];

/** Replace `{{key}}` / `{{key|fallback}}`. Unknown keys become their fallback (or nothing). */
export function fillVariables(text: string, vars: Partial<Record<string, string | number | null | undefined>>): string {
  return text.replace(/\{\{\s*([a-zA-Z]+)\s*(?:\|([^}]*))?\}\}/g, (_, key: string, fallback?: string) => {
    const v = vars[key];
    return v === null || v === undefined || v === '' ? (fallback ?? '').trim() : String(v);
  });
}

// ---------- DTOs ----------

/** Optional Hindi version of a message, sent to people whose language is Hindi. */
export interface MessageTranslation {
  subject: string;
  preheader: string | null;
  heading: string;
  body: string;
  ctaLabel: string | null;
  whatsappText?: string | null;
}

export interface InvitationReportItem {
  eventId: string;
  title: string;
  /** ISO date of the next (or last) function, if any. */
  eventDate: string | null;
  /** The event's own zone, so the report names the right day. */
  timezone: string;
  daysToEvent: number | null;
  periodViews: number;
  totalViews: number;
  visitors: number;
  guests: number;
  guestsOpened: number;
  attending: number;
  headcount: number;
  declined: number;
  maybe: number;
  newWishes: number;
}

export interface EmailAutomationDto {
  id: string;
  name: string;
  type: NotificationType;
  trigger: AutomationTrigger;
  config: AutomationTriggerConfig;
  audience: AudienceSpec;
  subject: string;
  preheader: string | null;
  heading: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  couponCode: string | null;
  heroImageUrl: string | null;
  hi: MessageTranslation | null;
  channel: NotificationChannel;
  whatsappText: string | null;
  whatsappSentCount: number;
  active: boolean;
  sentCount: number;
  deliveredCount: number;
  openedCount: number;
  clickedCount: number;
  sent7d: number;
  lastRunAt: string | null;
  lastSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailOverviewDto {
  reachable: number;
  whatsappReachable: number;
  whatsappConfigured: { updates: boolean; marketing: boolean };
  offersOptedIn: number;
  updatesOptedIn: number;
  suppressed: number;
  sent30d: number;
  campaigns30d: number;
  automationsActive: number;
  automationSent30d: number;
  openRate30d: number | null;
  clickRate30d: number | null;
}

export interface AudiencePreviewDto {
  /** People who get it on at least one channel. */
  count: number;
  email: number;
  whatsapp: number;
  sample: Array<{ email: string; name: string | null }>;
  /** Present when the selected type limits the audience (e.g. offer opt-in). */
  excluded?: number;
}
