import { z } from 'zod';
import {
  AUDIENCE_LOCALES,
  AUDIENCE_SEGMENTS,
  AUTOMATION_CADENCES,
  AUTOMATION_TRIGGERS,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPES,
  WHATSAPP_TEXT_MAX,
  type AudienceSpec,
  type NotificationChannel,
  type MessageTranslation,
  type NotificationType,
} from '../constants/notifications.js';
import { emailSchema } from './common.js';

// ---------- Offer / announcement email campaigns ----------

export const EMAIL_AUDIENCES = ['all', 'paid', 'never_paid', 'inactive_30d', 'designers'] as const;
export type EmailAudience = (typeof EMAIL_AUDIENCES)[number];

export const EMAIL_AUDIENCE_LABELS: Record<EmailAudience, string> = {
  all: 'Everyone subscribed',
  paid: 'Paying customers',
  never_paid: 'Never purchased',
  inactive_30d: 'Inactive for 30+ days',
  designers: 'Marketplace designers',
};

export const EMAIL_CAMPAIGN_STATUSES = ['draft', 'scheduled', 'sending', 'sent', 'failed'] as const;
export type EmailCampaignStatus = (typeof EMAIL_CAMPAIGN_STATUSES)[number];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => v || null);

export const audienceSpecSchema = z
  .object({
    segment: z.enum(AUDIENCE_SEGMENTS),
    days: z.number().int().min(1).max(365).nullish(),
    locale: z.enum(AUDIENCE_LOCALES).default('any'),
    emails: z
      .array(emailSchema)
      .max(1000)
      .nullish()
      .transform((v) => (v?.length ? [...new Set(v.map((e) => e.toLowerCase()))] : null)),
  })
  .refine((v) => v.segment !== 'emails' || !!v.emails?.length, { message: 'Add at least one email address', path: ['emails'] });

/** The message itself, shared by one-off campaigns and automations. */
const messageFields = {
  type: z.enum(NOTIFICATION_TYPES).default('offer'),
  subject: z.string().trim().min(3).max(150),
  preheader: optionalText(160),
  heading: z.string().trim().min(2).max(150),
  /**
   * Light markdown: blank line = paragraph, `## ` subheading, `- ` / `1. ` lists, `> ` callout,
   * `---` divider, `![alt](https://…)` image, `[[Button|/path]]` button, **bold**, [link](url),
   * and `{{firstName}}`-style variables.
   */
  body: z.string().trim().min(10).max(10000),
  ctaLabel: optionalText(40),
  /** Absolute https URL, a path on the site such as /templates, or a variable like {{eventLink}}. */
  ctaUrl: optionalText(500).refine((v) => !v || v.startsWith('/') || /^https:\/\//.test(v) || /^\{\{/.test(v), 'Use a https:// link or a path like /templates'),
  couponCode: optionalText(40).transform((v) => (v ? v.toUpperCase() : null)),
  heroImageUrl: optionalText(1000).refine((v) => !v || /^https:\/\//.test(v), 'Use a https:// image link'),
  channel: z.enum(NOTIFICATION_CHANNELS).default('email'),
  /** WhatsApp message (one paragraph, variables allowed). Empty = built from the heading and body. */
  whatsappText: optionalText(WHATSAPP_TEXT_MAX),
  /** Optional Hindi version; dropped unless subject, heading and body are all filled. */
  hi: z
    .object({
      subject: z.string().trim().max(150).default(''),
      preheader: optionalText(160),
      heading: z.string().trim().max(150).default(''),
      body: z.string().trim().max(10000).default(''),
      ctaLabel: optionalText(40),
      whatsappText: optionalText(WHATSAPP_TEXT_MAX),
    })
    .nullish()
    .transform((v) => (v && v.subject.length >= 3 && v.heading.length >= 2 && v.body.length >= 10 ? v : null)),
};

const ctaPair = (v: { ctaLabel: string | null; ctaUrl: string | null }) => !v.ctaLabel === !v.ctaUrl;

export const emailCampaignInputSchema = z
  .object({
    ...messageFields,
    audienceSpec: audienceSpecSchema.optional(),
    /** Legacy single-key audience; used when `audienceSpec` is missing. */
    audience: z.enum(EMAIL_AUDIENCES).optional(),
  })
  .refine(ctaPair, { message: 'Give the button both a label and a link', path: ['ctaUrl'] });
export type EmailCampaignInput = z.input<typeof emailCampaignInputSchema>;

export const automationConfigSchema = z.object({
  days: z.number().int().min(0).max(365).nullish(),
  cadence: z.enum(AUTOMATION_CADENCES).nullish(),
  hour: z.number().int().min(0).max(23).nullish(),
  weekday: z.number().int().min(0).max(6).nullish(),
  monthday: z.number().int().min(1).max(28).nullish(),
  skipQuiet: z.boolean().nullish(),
});

export const emailAutomationInputSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    ...messageFields,
    trigger: z.enum(AUTOMATION_TRIGGERS),
    config: automationConfigSchema.default({}),
    audience: audienceSpecSchema.default({ segment: 'all', locale: 'any', emails: null }),
    active: z.boolean().default(false),
  })
  .refine(ctaPair, { message: 'Give the button both a label and a link', path: ['ctaUrl'] })
  .refine((v) => v.trigger !== 'recurring' || !!v.config.cadence, { message: 'Pick how often it runs', path: ['config', 'cadence'] });
export type EmailAutomationInput = z.input<typeof emailAutomationInputSchema>;

export const audiencePreviewSchema = z.object({
  audience: audienceSpecSchema,
  type: z.enum(NOTIFICATION_TYPES).default('offer'),
  channel: z.enum(NOTIFICATION_CHANNELS).default('email'),
});

// ---------- Write with AI ----------

export const MAIL_AI_MODES = ['draft', 'rewrite', 'shorter', 'warmer', 'urgent', 'translate', 'subjects', 'whatsapp'] as const;
export type MailAiMode = (typeof MAIL_AI_MODES)[number];

export const mailAiInputSchema = z.object({
  mode: z.enum(MAIL_AI_MODES),
  /** What the email is about, in the admin's words (draft mode). */
  brief: z.string().trim().max(2000).default(''),
  type: z.enum(NOTIFICATION_TYPES),
  audience: z.string().trim().max(200).default(''),
  /** Write the Hindi version too (draft / rewrite). */
  withHindi: z.boolean().default(false),
  current: z
    .object({
      subject: z.string().max(150).default(''),
      preheader: z.string().max(160).default(''),
      heading: z.string().max(150).default(''),
      body: z.string().max(10000).default(''),
      ctaLabel: z.string().max(40).default(''),
      ctaUrl: z.string().max(500).default(''),
      couponCode: z.string().max(40).default(''),
      whatsappText: z.string().max(WHATSAPP_TEXT_MAX).default(''),
    })
    .default({ subject: '', preheader: '', heading: '', body: '', ctaLabel: '', ctaUrl: '', couponCode: '', whatsappText: '' }),
});
export type MailAiInput = z.input<typeof mailAiInputSchema>;

export interface MailAiResult {
  subject?: string;
  preheader?: string;
  heading?: string;
  body?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  whatsappText?: string;
  hi?: { subject: string; preheader: string; heading: string; body: string; ctaLabel: string; whatsappText: string } | null;
  subjectIdeas?: string[];
}

/** Test sends: your own address, plus up to five teammates. */
export const emailTestSchema = z.object({ to: z.array(emailSchema).max(5).optional() });

/** Send now (omit) or at a future time. */
export const emailCampaignSendSchema = z.object({ scheduledAt: z.iso.datetime({ offset: true }).optional() });

export interface EmailSuppressionDto {
  email: string;
  reason: string;
  createdAt: string;
}

export interface EmailCampaignDto {
  id: string;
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
  whatsappFailedCount: number;
  type: NotificationType;
  /** Legacy key, kept for old rows; `audienceSpec` is the source of truth. */
  audience: string;
  audienceSpec: AudienceSpec;
  status: EmailCampaignStatus;
  scheduledAt: string | null;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  deliveredCount: number;
  openedCount: number;
  clickedCount: number;
  bouncedCount: number;
  createdAt: string;
  sentAt: string | null;
}

/** Transactional templates the admin gallery can preview with sample data. */
export interface EmailTemplateInfo {
  kind: string;
  label: string;
  group: 'Sign-in' | 'Account' | 'Payments' | 'Marketplace' | 'Offers' | 'Automations' | 'Admin';
}
