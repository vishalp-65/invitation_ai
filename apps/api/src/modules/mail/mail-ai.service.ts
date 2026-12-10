import { OpenRouterError, type OpenRouterClient } from '@cardai/ai';
import { aiGenerations, type Database } from '@cardai/db';
import {
  MAIL_VARIABLES,
  NOTIFICATION_TYPE_INFO,
  notificationConsent,
  WHATSAPP_TEXT_MAX,
  type MailAiInput,
  type MailAiResult,
  type mailAiInputSchema,
} from '@cardai/shared';
import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth.decorators.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, OPENROUTER } from '../../infra/infra.module.js';

type Input = z.output<typeof mailAiInputSchema>;

/**
 * Strict JSON schemas need every key present, so the model always returns all fields; empty
 * strings mean "not asked for" and are dropped before the answer goes back.
 */
const outputSchema = z.object({
  subject: z.string(),
  preheader: z.string(),
  heading: z.string(),
  body: z.string(),
  ctaLabel: z.string(),
  ctaUrl: z.string(),
  whatsappText: z.string(),
  hiSubject: z.string(),
  hiPreheader: z.string(),
  hiHeading: z.string(),
  hiBody: z.string(),
  hiCtaLabel: z.string(),
  hiWhatsappText: z.string(),
  subjectIdeas: z.array(z.string()),
});
type Output = z.infer<typeof outputSchema>;

const FORMAT = `Body format (light markdown, nothing else works):
- Blank line between paragraphs. "## Title" for a small subheading.
- "- item" bullets, "1. item" numbered steps.
- "> **Title** text" for a highlighted note.
- **bold**, [link text](https://... or /path).
- "[[Button text|/path]]" for an extra button inside the body (rarely).
Variables (only these, written exactly): ${MAIL_VARIABLES.map((v) => `{{${v.key}}}`).join(', ')}. A fallback is written {{firstName|there}}.`;

const SITE_PATHS = '/designs (all designs), /pricing, /dashboard (their invitations), /create (start a new invitation), /dashboard/settings';

const INSTRUCTIONS: Record<Input['mode'], string> = {
  draft: 'Write a complete new message from the brief.',
  rewrite: 'Rewrite the current message so it reads better. Keep every fact, offer, date, code and link.',
  shorter: 'Make the current message about half as long. Keep every fact, offer, date, code and link.',
  warmer: 'Make the current message warmer and more personal, like a friendly note from a small Indian team. Keep every fact.',
  urgent: 'Give the current message honest urgency (a real deadline or limited time ONLY if the message already says so). Keep every fact.',
  translate: 'Translate the current message into natural, everyday Hindi (Devanagari) as Indian families speak it, not formal or literal. Fill only the hi* fields; keep English words people use in Hindi (RSVP, video, link, invitation is "निमंत्रण").',
  subjects: 'Suggest 5 different subject lines for the current message (each under 60 characters, no clickbait, no ALL CAPS). Fill only subjectIdeas.',
  whatsapp: `Write the WhatsApp version of the current message: one short paragraph (under 400 characters), plain and friendly, with *bold* for one key phrase at most and the main link written out in full. Fill only whatsappText (and hiWhatsappText if Hindi is asked for).`,
};

/**
 * "Write with AI" for the admin composer: drafts, rewrites, translations, subject ideas and the
 * WhatsApp version. Text models only (never images). The admin always reviews before sending;
 * nothing here sends anything.
 */
@Injectable()
export class MailAiService {
  private readonly logger = new Logger(MailAiService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Database,
    @Inject(OPENROUTER) private readonly ai: OpenRouterClient,
  ) {}

  async write(admin: AuthUser, input: Input): Promise<MailAiResult> {
    if (!this.env.OPENROUTER_API_KEY) throw new ServiceUnavailableException('AI is not configured (OPENROUTER_API_KEY)');
    const info = NOTIFICATION_TYPE_INFO[input.type];
    const consent = notificationConsent(input.type);
    const c = input.current;
    const hindi = input.withHindi || input.mode === 'translate';
    const system = [
      'You write emails and WhatsApp messages for Noyta (noyta.in), an Indian app for making wedding and event invitations: cards, video invitations and invitation websites with RSVP.',
      'Readers are Indian hosts and families, many on phones. Write simply and warmly, like a small helpful team. Short sentences. No hype words (revolutionary, unlock, elevate, game-changer), no emojis in the email, at most one in WhatsApp.',
      'Never invent facts: no discounts, prices, dates, numbers, features or deadlines that are not in the brief or the current message. If a coupon code is given, mention it exactly; otherwise do not mention codes.',
      consent === 'service'
        ? 'This is a service notice (bug, outage or policy): plain and factual, say what happened, who is affected, what we did, and what the reader should do, if anything. No selling.'
        : consent === 'marketing'
          ? 'This is a promotional message: one clear offer or idea, one action.'
          : 'This is a product update: what changed and why it helps them, one action.',
      `Message type: ${info.label} (${info.hint}).`,
      FORMAT,
      `Links: use a full https URL given in the brief, or one of these site paths: ${SITE_PATHS}. Do not make up other URLs.`,
      'Field limits: subject ≤ 60 characters ideally (max 150); preheader ≤ 100; heading ≤ 70; button text ≤ 25; body 60–180 words unless asked otherwise.',
      `WhatsApp text (whatsappText): one paragraph, no line breaks, under ${Math.min(400, WHATSAPP_TEXT_MAX)} characters, may use {{variables}} and *bold*. Do not add an opt-out line: the template footer has it.`,
      hindi
        ? 'Also write the Hindi version (hi* fields) in natural everyday Hindi in Devanagari, same meaning and variables, keep {{variables}} and links unchanged.'
        : 'Leave all hi* fields empty.',
      'Return every field; use an empty string for any field you were not asked to write, and an empty list for subjectIdeas unless asked for ideas.',
    ].join('\n');
    const user = [
      `Task: ${INSTRUCTIONS[input.mode]}`,
      input.brief ? `Brief from the admin: ${input.brief}` : '',
      input.audience ? `Who gets it: ${input.audience}` : '',
      c.couponCode ? `Coupon code: ${c.couponCode}` : '',
      c.ctaUrl ? `Main button link: ${c.ctaUrl}` : '',
      input.mode !== 'draft' || c.body
        ? `Current message:\nSubject: ${c.subject}\nPreheader: ${c.preheader}\nHeading: ${c.heading}\nBody:\n${c.body}\nButton: ${c.ctaLabel}\nWhatsApp: ${c.whatsappText}`
        : '',
      input.mode === 'draft' ? 'Write all English fields, including whatsappText. Pick a fitting ctaUrl from the allowed links (or leave empty if no action fits).' : '',
      ['rewrite', 'shorter', 'warmer', 'urgent'].includes(input.mode) ? 'Return the improved subject, preheader, heading, body and ctaLabel; also update whatsappText to match.' : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const { data, usage } = await this.ai.chatJson({
        models: this.env.AI_TEXT_MODELS,
        system,
        user,
        schema: outputSchema,
        schemaName: 'notification_copy',
        temperature: input.mode === 'subjects' ? 0.9 : 0.7,
        maxTokens: hindi ? 3500 : 2000,
        userId: admin.id,
      });
      await this.db
        .insert(aiGenerations)
        .values({ kind: 'wording', userId: admin.id, status: 'completed', completedAt: new Date(), model: usage.model, costUsd: usage.costUsd?.toString(), input: { mail: input.mode, type: input.type } as never })
        .catch((err: unknown) => this.logger.warn({ err }, 'failed to log AI generation'));
      return toResult(data, input.mode, hindi);
    } catch (err) {
      if (err instanceof OpenRouterError) {
        this.logger.error({ status: err.status, body: err.body }, 'OpenRouter error (mail AI)');
        throw new ServiceUnavailableException('AI is busy, please try again in a moment');
      }
      throw err;
    }
  }
}

const clip = (s: string, max: number) => s.trim().slice(0, max);
const safeUrl = (u: string) => (/^(https:\/\/|\/)[^\s<>"']*$/.test(u.trim()) ? u.trim().slice(0, 500) : '');

/** Only what the mode asked for, clipped to the composer's limits. */
export function toResult(d: Output, mode: MailAiInput['mode'], hindi: boolean): MailAiResult {
  const out: MailAiResult = {};
  const en = mode === 'draft' || mode === 'rewrite' || mode === 'shorter' || mode === 'warmer' || mode === 'urgent';
  if (en) {
    if (d.subject.trim()) out.subject = clip(d.subject, 150);
    if (d.preheader.trim()) out.preheader = clip(d.preheader, 160);
    if (d.heading.trim()) out.heading = clip(d.heading, 150);
    if (d.body.trim()) out.body = clip(d.body, 10000);
    if (d.ctaLabel.trim()) out.ctaLabel = clip(d.ctaLabel, 40);
    if (mode === 'draft' && safeUrl(d.ctaUrl)) out.ctaUrl = safeUrl(d.ctaUrl);
  }
  if ((en || mode === 'whatsapp') && d.whatsappText.trim()) out.whatsappText = clip(d.whatsappText.replace(/\s+/g, ' '), WHATSAPP_TEXT_MAX);
  if (mode === 'subjects') out.subjectIdeas = d.subjectIdeas.map((s) => clip(s, 150)).filter(Boolean).slice(0, 6);
  if (hindi && (d.hiSubject.trim() || d.hiBody.trim() || d.hiWhatsappText.trim())) {
    out.hi = {
      subject: clip(d.hiSubject, 150),
      preheader: clip(d.hiPreheader, 160),
      heading: clip(d.hiHeading, 150),
      body: clip(d.hiBody, 10000),
      ctaLabel: clip(d.hiCtaLabel, 40),
      whatsappText: clip(d.hiWhatsappText.replace(/\s+/g, ' '), WHATSAPP_TEXT_MAX),
    };
  }
  return out;
}
