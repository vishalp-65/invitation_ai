import {
  audiencePreviewSchema,
  emailAutomationInputSchema,
  emailCampaignInputSchema,
  emailCampaignSendSchema,
  emailSchema,
  emailTestSchema,
  mailAiInputSchema,
  NOTIFICATION_TYPES,
  WHATSAPP_TEXT_MAX,
  type NotificationType,
} from '@cardai/shared';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Logger,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { eq, users } from '@cardai/db';
import { CurrentUser, Public, RateLimit, SkipRateLimit, type AuthedRequest, type AuthUser } from '../../common/auth.decorators.js';
import { UuidParam, ZBody, ZQuery } from '../../common/zod.js';
import { ENV, type Env } from '../../config/env.js';
import { AdminGuard, AdminScopes } from '../admin/admin-access.js';
import { AudienceService } from './audience.service.js';
import { NotifyService } from './notify.service.js';
import { MailAiService } from './mail-ai.service.js';
import { AutomationsService } from './automations.service.js';
import { CampaignsService } from './campaigns.service.js';
import { MailService, type MailList } from './mail.service.js';
import { renderMail, TEMPLATE_INFO, TEMPLATES, type MailKind } from './templates/index.js';

const unsubQuery = z.object({ u: z.uuid(), t: z.string().min(16).max(64), l: z.enum(['offers', 'updates']).default('offers') });
type UnsubQuery = z.infer<typeof unsubQuery>;

/** Public mail endpoints: unsubscribe links and the Resend bounce/complaint webhook. */
@Controller('mail')
export class MailController {
  private readonly logger = new Logger(MailController.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly mail: MailService,
    private readonly campaigns: CampaignsService,
    private readonly automations: AutomationsService,
    private readonly audience: AudienceService,
    private readonly notify: NotifyService,
  ) {}

  /**
   * Host asks for their invitation's numbers by email (views, people reached, RSVPs, wishes, last
   * 7 days). Owner only; they asked for it, so it goes even if update emails are off.
   */
  @Post('report/:eventId')
  @HttpCode(200)
  @RateLimit({ limit: 5, windowSec: 3600, by: 'user' })
  async emailReport(@CurrentUser() me: AuthUser, @UuidParam('eventId') eventId: string) {
    const [member] = await this.audience.members(eq(users.id, me.id), 1);
    if (!member?.email) throw new BadRequestException('Add and verify an email address in Settings first.');
    if (await this.mail.isSuppressed(member.email)) throw new BadRequestException('Email to your address is blocked after a bounce. Contact support.');
    const report = (await this.audience.reports([me.id], 7, eventId)).get(me.id);
    if (!report?.length) throw new NotFoundException('Invitation not found');
    const title = report[0]!.title;
    const msg = {
      type: 'invitation_report' as const,
      subject: `Your report: ${title}`,
      preheader: 'Views, guests reached, RSVPs and wishes from the last 7 days.',
      heading: 'Here is how your invitation is doing',
      body: 'You asked for the latest numbers. Here they are, from the last 7 days.',
      ctaLabel: null,
      ctaUrl: null,
      couponCode: null,
      heroImageUrl: null,
      hi: {
        subject: `आपकी रिपोर्ट: ${title}`,
        preheader: 'पिछले 7 दिनों के व्यू, मेहमान, RSVP और शुभकामनाएँ।',
        heading: 'आपका निमंत्रण कैसा चल रहा है',
        body: 'आपने ताज़ा आँकड़े माँगे थे। ये रहे पिछले 7 दिनों के आँकड़े।',
        ctaLabel: null,
      },
    };
    const mail = this.notify.outgoing(msg, member, { tag: 'report_on_demand' }, { report, reportDays: 7 });
    await this.mail.sendBatch([mail], `report-${eventId}-${Date.now()}`);
    return { to: member.email };
  }

  /** Both the confirmation page and the RFC 8058 one-click POST (Gmail / Yahoo) land here. */
  @Public()
  @Post('unsubscribe')
  @HttpCode(200)
  @RateLimit({ limit: 30, windowSec: 600, by: 'ip' })
  async unsubscribe(@ZQuery(unsubQuery) q: UnsubQuery) {
    this.check(q);
    await this.mail.setPreference(q.u, q.l as MailList, false);
    return { subscribed: false, list: q.l };
  }

  @Public()
  @Post('resubscribe')
  @HttpCode(200)
  @RateLimit({ limit: 30, windowSec: 600, by: 'ip' })
  async resubscribe(@ZQuery(unsubQuery) q: UnsubQuery) {
    this.check(q);
    await this.mail.setPreference(q.u, q.l as MailList, true);
    return { subscribed: true, list: q.l };
  }

  private check(q: UnsubQuery) {
    if (!this.mail.verifyUnsubscribe(q.u, q.t)) throw new BadRequestException('This unsubscribe link is not valid.');
  }

  /**
   * Resend → us (Svix-signed). Hard bounces and spam complaints go on the suppression list so we
   * stop mailing them, which protects the sending domain's reputation.
   */
  @Public()
  @SkipRateLimit()
  @Post('webhooks/resend')
  @HttpCode(200)
  async resendWebhook(
    @Req() req: AuthedRequest & { rawBody?: Buffer },
    @Headers('svix-id') id?: string,
    @Headers('svix-timestamp') ts?: string,
    @Headers('svix-signature') sig?: string,
  ) {
    const secret = this.env.RESEND_WEBHOOK_SECRET;
    if (!secret) throw new NotFoundException();
    const raw = req.rawBody?.toString('utf8') ?? '';
    if (!id || !ts || !sig || !verifySvix(secret, id, ts, sig, raw)) throw new BadRequestException('Invalid signature');

    const evt = JSON.parse(raw) as {
      type: string;
      data?: { email_id?: string; to?: string[] | string; bounce?: { type?: string }; tags?: Record<string, string> | Array<{ name: string; value: string }> };
    };
    const to = ([] as string[]).concat(evt.data?.to ?? []);
    const tags = evt.data?.tags;
    const tag = (name: string) => (Array.isArray(tags) ? tags.find((t) => t.name === name)?.value : tags?.[name]);
    const campaignId = tag('campaign');
    const automationId = tag('automation');
    const stat = ({ 'email.delivered': 'delivered', 'email.opened': 'opened', 'email.clicked': 'clicked', 'email.bounced': 'bounced' } as const)[evt.type as 'email.delivered'];
    if (campaignId && stat && evt.data?.email_id) await this.campaigns.recordEvent(campaignId, stat, evt.data.email_id);
    if (automationId && stat && (stat as string) !== 'bounced' && evt.data?.email_id && (await this.campaigns.firstEvent(evt.data.email_id, stat))) {
      await this.automations.recordEvent(automationId, stat as 'delivered' | 'opened' | 'clicked');
    }
    if (evt.type === 'email.bounced' && evt.data?.bounce?.type !== 'Transient') {
      await Promise.all(to.map((e) => this.mail.suppress(e, 'bounced')));
    } else if (evt.type === 'email.complained') {
      await Promise.all(to.map((e) => this.mail.suppress(e, 'complained')));
    }
    if (to.length && (evt.type === 'email.bounced' || evt.type === 'email.complained')) this.logger.warn(`Resend ${evt.type} for ${to.length} address(es)`);
    return { ok: true };
  }
}

const campaignBody = ZBody(emailCampaignInputSchema);
const automationBody = ZBody(emailAutomationInputSchema);
const localeQuery = z.object({ locale: z.enum(['en', 'hi']).default('en') });
type CampaignBody = z.output<typeof emailCampaignInputSchema>;
type AutomationBody = z.output<typeof emailAutomationInputSchema>;

/** Admin: system email gallery, notification campaigns of every type, automations. */
@UseGuards(AdminGuard)
@AdminScopes('marketing')
@Controller('admin/emails')
export class AdminMailController {
  constructor(
    private readonly mail: MailService,
    private readonly campaigns: CampaignsService,
    private readonly audience: AudienceService,
    private readonly automations: AutomationsService,
    private readonly writer: MailAiService,
  ) {}

  /** "Write with AI": draft, rewrite, translate, subject ideas, WhatsApp version. Returns text only; sends nothing. */
  @Post('ai')
  @HttpCode(200)
  @RateLimit({ limit: 40, windowSec: 3600, by: 'user' })
  writeWithAi(@CurrentUser() me: AuthUser, @ZBody(mailAiInputSchema) body: z.output<typeof mailAiInputSchema>) {
    return this.writer.write(me, body);
  }

  @Get('overview')
  overview() {
    return this.automations.overview();
  }

  @Get('templates')
  templates() {
    return { provider: this.mail.provider, items: TEMPLATE_INFO };
  }

  /** A template rendered with its sample data, for the preview iframe. */
  @Get('templates/:kind/preview')
  previewTemplate(@Param('kind') kind: string, @ZQuery(localeQuery) q: { locale: 'en' | 'hi' }) {
    if (!Object.hasOwn(TEMPLATES, kind)) throw new NotFoundException('Unknown template');
    const k = kind as MailKind;
    const r = renderMail(k, TEMPLATES[k].sample as never, this.mail.ctx(q.locale, '#unsubscribe'));
    return { subject: r.subject, html: r.html, text: r.text };
  }

  @Get('campaigns')
  list() {
    return this.campaigns.list();
  }

  /** Size of an audience for a type (consent applied), a few names, and how many consent leaves out. */
  @Post('audience')
  @HttpCode(200)
  audiencePreview(@ZBody(audiencePreviewSchema) body: z.output<typeof audiencePreviewSchema>) {
    return this.audience.preview(body.audience, body.type, body.channel);
  }

  /**
   * Live preview of unsaved composer content (campaign or automation). Lenient: renders whatever is
   * filled in so far. `previewAs` renders it for a real account (their variables and numbers).
   */
  @Post('campaigns/preview')
  @HttpCode(200)
  preview(@Body() body: Record<string, unknown>) {
    const s = (k: string, max: number) => (typeof body?.[k] === 'string' ? (body[k] as string).slice(0, max) : '');
    const type = (NOTIFICATION_TYPES as readonly string[]).includes(s('type', 40)) ? (s('type', 40) as NotificationType) : 'offer';
    const hero = s('heroImageUrl', 1000);
    const as = s('previewAs', 200).trim();
    const hiRaw = (body?.hi ?? null) as Record<string, unknown> | null;
    const hs = (k: string, max: number) => (hiRaw && typeof hiRaw[k] === 'string' ? (hiRaw[k] as string).slice(0, max) : '');
    const hi = hs('subject', 150) || hs('heading', 150) || hs('body', 10000)
      ? { subject: hs('subject', 150) || s('subject', 150) || 'Subject', preheader: hs('preheader', 160) || null, heading: hs('heading', 150) || s('heading', 150) || 'Heading', body: hs('body', 10000) || s('body', 10000) || '…', ctaLabel: hs('ctaLabel', 40) || null }
      : null;
    return this.campaigns.preview(
      {
        type,
        subject: s('subject', 150) || 'Subject',
        preheader: s('preheader', 160) || null,
        heading: s('heading', 150) || 'Your heading',
        body: s('body', 10000) || 'Write your message…',
        ctaLabel: s('ctaLabel', 40) || null,
        ctaUrl: s('ctaUrl', 500) || null,
        couponCode: s('couponCode', 40).toUpperCase() || null,
        heroImageUrl: /^https:\/\//.test(hero) ? hero : null,
        hi: hi ? { ...hi, whatsappText: hs('whatsappText', WHATSAPP_TEXT_MAX) || null } : null,
        whatsappText: s('whatsappText', WHATSAPP_TEXT_MAX) || null,
      },
      body?.locale === 'hi' ? 'hi' : 'en',
      as && emailSchema.safeParse(as).success ? as : null,
    );
  }

  @Post('campaigns')
  create(@CurrentUser() me: AuthUser, @campaignBody body: CampaignBody) {
    return this.campaigns.create(me, body);
  }

  @Put('campaigns/:id')
  update(@CurrentUser() me: AuthUser, @UuidParam('id') id: string, @campaignBody body: CampaignBody) {
    return this.campaigns.update(me, id, body);
  }

  @Post('campaigns/:id/duplicate')
  @HttpCode(200)
  duplicate(@CurrentUser() me: AuthUser, @UuidParam('id') id: string) {
    return this.campaigns.duplicate(me, id);
  }

  @Delete('campaigns/:id')
  @HttpCode(204)
  remove(@CurrentUser() me: AuthUser, @UuidParam('id') id: string) {
    return this.campaigns.remove(me, id);
  }

  @Post('campaigns/:id/test')
  @HttpCode(200)
  @RateLimit({ limit: 20, windowSec: 3600, by: 'user' })
  test(@CurrentUser() me: AuthUser, @UuidParam('id') id: string, @ZBody(emailTestSchema) body: z.infer<typeof emailTestSchema>) {
    return this.campaigns.sendTest(me, id, body.to);
  }

  /** Send now, or schedule with `{ scheduledAt }`. */
  @Post('campaigns/:id/send')
  @HttpCode(200)
  send(@CurrentUser() me: AuthUser, @UuidParam('id') id: string, @ZBody(emailCampaignSendSchema) body: z.infer<typeof emailCampaignSendSchema>) {
    return this.campaigns.send(me, id, body.scheduledAt);
  }

  @Post('campaigns/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() me: AuthUser, @UuidParam('id') id: string) {
    return this.campaigns.cancel(me, id);
  }

  // ---------- Automations ----------

  @Get('automations')
  automationList() {
    return this.automations.list();
  }

  @Post('automations')
  automationCreate(@CurrentUser() me: AuthUser, @automationBody body: AutomationBody) {
    return this.automations.create(me, body);
  }

  @Put('automations/:id')
  automationUpdate(@CurrentUser() me: AuthUser, @UuidParam('id') id: string, @automationBody body: AutomationBody) {
    return this.automations.update(me, id, body);
  }

  @Post('automations/:id/active')
  @HttpCode(200)
  automationActive(@CurrentUser() me: AuthUser, @UuidParam('id') id: string, @ZBody(z.object({ active: z.boolean() })) body: { active: boolean }) {
    return this.automations.setActive(me, id, body.active);
  }

  @Delete('automations/:id')
  @HttpCode(204)
  automationRemove(@CurrentUser() me: AuthUser, @UuidParam('id') id: string) {
    return this.automations.remove(me, id);
  }

  @Post('automations/:id/test')
  @HttpCode(200)
  @RateLimit({ limit: 20, windowSec: 3600, by: 'user' })
  automationTest(@CurrentUser() me: AuthUser, @UuidParam('id') id: string, @ZBody(emailTestSchema) body: z.infer<typeof emailTestSchema>) {
    return this.automations.test(me, id, body.to);
  }

  @Post('automations/:id/run')
  @HttpCode(200)
  @RateLimit({ limit: 10, windowSec: 600, by: 'user' })
  automationRun(@CurrentUser() me: AuthUser, @UuidParam('id') id: string) {
    return this.automations.runNow(me, id);
  }

  @Get('automations/:id/recent')
  automationRecent(@UuidParam('id') id: string) {
    return this.automations.recent(id);
  }

  @Get('automations/:id/due')
  automationDue(@UuidParam('id') id: string) {
    return this.automations.dueCount(id);
  }

  // ---------- Suppression list ----------

  @Get('suppressions')
  suppressions(@ZQuery(z.object({ q: z.string().trim().max(120).optional() })) q: { q?: string }) {
    return this.mail.listSuppressions(q.q);
  }

  @Post('suppressions')
  @HttpCode(204)
  async suppress(@ZBody(z.object({ email: emailSchema })) body: { email: string }) {
    await this.mail.suppress(body.email, 'manual');
  }

  /** Lets mail flow to an address again, e.g. after the person fixed their mailbox. */
  @Delete('suppressions/:email')
  @HttpCode(204)
  async unsuppress(@Param('email') email: string) {
    await this.mail.unsuppress(email);
  }
}

/** Svix signature check used by Resend webhooks: HMAC-SHA256 of `id.timestamp.body`, 5 min tolerance. */
function verifySvix(secret: string, id: string, ts: string, header: string, body: string): boolean {
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest();
  return header.split(' ').some((part) => {
    const [, sig] = part.split(',');
    if (!sig) return false;
    const got = Buffer.from(sig, 'base64');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}
