import { and, coupons, desc, emailCampaigns, eq, inArray, sql, users, type Database, type SQL } from '@cardai/db';
import {
  legacyAudienceSpec,
  MAIL_VARIABLES,
  notificationConsent,
  QUEUES,
  usesEmail,
  usesWhatsApp,
  type NotificationChannel,
  type AudienceSpec,
  type EmailCampaignDto,
  type EmailCampaignStatus,
  type InvitationReportItem,
  type emailCampaignInputSchema,
  type NotificationType,
} from '@cardai/shared';
import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth.decorators.js';
import { AuditService } from '../audit/audit.service.js';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import { AudienceService, type AudienceMember } from './audience.service.js';
import { MailService, type EmailJob } from './mail.service.js';
import { BATCH_LIMIT } from './mail.transport.js';
import { WhatsAppClient } from '../whatsapp/whatsapp.client.js';
import { NotifyService, type NotificationMessage } from './notify.service.js';
import { TEMPLATES, type MailLocale } from './templates/index.js';

type Row = typeof emailCampaigns.$inferSelect;
type Input = z.output<typeof emailCampaignInputSchema>;
/** Pause between batch requests so one campaign stays under Resend's per-second rate limit. */
const BATCH_PAUSE_MS = 600;
/** Failed batches are retried on their own a few minutes later. */
const RETRY_DELAY_MS = 3 * 60_000;
/** Campaign invitation reports cover the last week. */
const REPORT_DAYS = 7;
type Stat = 'delivered' | 'opened' | 'clicked' | 'bounced';
const STAT_COLUMN = {
  delivered: emailCampaigns.deliveredCount,
  opened: emailCampaigns.openedCount,
  clicked: emailCampaigns.clickedCount,
  bounced: emailCampaigns.bouncedCount,
} as const;

export const specOf = (r: Pick<Row, 'audience' | 'audienceSpec'>): AudienceSpec => r.audienceSpec ?? legacyAudienceSpec(r.audience);

const toDto = (r: Row): EmailCampaignDto => ({
  id: r.id,
  subject: r.subject,
  preheader: r.preheader,
  heading: r.heading,
  body: r.body,
  ctaLabel: r.ctaLabel,
  ctaUrl: r.ctaUrl,
  couponCode: r.couponCode,
  heroImageUrl: r.heroImageUrl,
  hi: r.hi ?? null,
  channel: r.channel as NotificationChannel,
  whatsappText: r.whatsappText,
  whatsappSentCount: r.whatsappSentCount,
  whatsappFailedCount: r.whatsappFailedCount,
  type: r.type as NotificationType,
  audience: r.audience,
  audienceSpec: specOf(r),
  status: r.status as EmailCampaignStatus,
  scheduledAt: r.scheduledAt?.toISOString() ?? null,
  recipientCount: r.recipientCount,
  sentCount: r.sentCount,
  failedCount: r.failedCount,
  deliveredCount: r.deliveredCount,
  openedCount: r.openedCount,
  clickedCount: r.clickedCount,
  bouncedCount: r.bouncedCount,
  createdAt: r.createdAt.toISOString(),
  sentAt: r.sentAt?.toISOString() ?? null,
});

export const messageOf = (c: Pick<Row, 'type' | 'subject' | 'preheader' | 'heading' | 'body' | 'ctaLabel' | 'ctaUrl' | 'couponCode' | 'heroImageUrl' | 'hi' | 'whatsappText'>): NotificationMessage => ({
  type: c.type as NotificationType,
  subject: c.subject,
  preheader: c.preheader ?? null,
  heading: c.heading,
  body: c.body,
  ctaLabel: c.ctaLabel ?? null,
  ctaUrl: c.ctaUrl ?? null,
  couponCode: c.couponCode ? c.couponCode.toUpperCase() : null,
  heroImageUrl: c.heroImageUrl ?? null,
  hi: c.hi ?? null,
  whatsappText: c.whatsappText ?? null,
});

/** Stand-in recipient for previews when no real person is picked. */
export function sampleMember(): AudienceMember {
  const v = Object.fromEntries(MAIL_VARIABLES.map((m) => [m.key, m.sample])) as Record<string, string>;
  return {
    id: '00000000-0000-4000-8000-000000000000',
    email: v.email!,
    phone: '+919876543210',
    viaEmail: true,
    viaWhatsApp: true,
    name: v.name!,
    locale: 'en',
    paid: true,
    invitationCount: 2,
    latestInvitation: v.latestInvitation!,
  };
}

@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly mail: MailService,
    private readonly audience: AudienceService,
    private readonly notify: NotifyService,
    private readonly wa: WhatsAppClient,
    @InjectQueue(QUEUES.email) private readonly queue: Queue<EmailJob>,
    private readonly audit: AuditService,
  ) {}

  /** Who may get offer email right now. Shared with the lifecycle automations. */
  eligibleWhere(): SQL {
    return this.audience.consentWhere('marketing');
  }

  private whereOf(row: Row): SQL {
    return this.audience.where(specOf(row), row.type as NotificationType, row.channel as NotificationChannel);
  }

  private routeOf(row: Row) {
    return this.audience.routes(row.type as NotificationType, row.channel as NotificationChannel);
  }

  /** WhatsApp sending needs the approved template for this kind of message. */
  checkChannel(type: NotificationType, channel: NotificationChannel) {
    if (usesWhatsApp(channel) && !this.notify.whatsappTemplate(type)) {
      const which = notificationConsent(type) === 'marketing' ? 'WHATSAPP_MARKETING_TEMPLATE' : 'WHATSAPP_UPDATE_TEMPLATE';
      throw new BadRequestException(`WhatsApp is not set up for this type yet (needs the WhatsApp Cloud API and ${which}). Choose Email, or set it up first.`);
    }
  }

  async list(): Promise<EmailCampaignDto[]> {
    const rows = await this.db.select().from(emailCampaigns).orderBy(desc(emailCampaigns.createdAt)).limit(200);
    return rows.map(toDto);
  }

  /**
   * Renders the message as one recipient would see it: a real person (by email, with their own
   * variables and invitation numbers) or a sample one.
   */
  async preview(msg: NotificationMessage, locale: MailLocale = 'en', asEmail?: string | null) {
    let member = sampleMember();
    let report = msg.type === 'invitation_report' ? TEMPLATES['report.invitations'].sample.report! : undefined;
    if (asEmail) {
      const [real] = await this.audience.members(sql`lower(${users.email}) = ${asEmail.toLowerCase()}`, 1);
      if (!real) throw new BadRequestException(`No verified account uses ${asEmail}`);
      member = real;
      if (msg.type === 'invitation_report') report = (await this.audience.reports([real.id], REPORT_DAYS)).get(real.id) ?? [];
    }
    const extra = { report, reportDays: REPORT_DAYS };
    const r = this.notify.render(msg, member, extra, locale);
    return { subject: r.subject, html: r.html, text: r.text, to: member.email ?? member.phone, whatsapp: this.notify.whatsappText(msg, member, extra, locale) };
  }

  async create(admin: AuthUser, input: Input) {
    await this.checkCoupon(input.couponCode);
    const [row] = await this.db
      .insert(emailCampaigns)
      .values({ ...this.columns(input), createdBy: admin.id })
      .returning();
    this.audit.log(admin, 'email_campaign.create', row!.id, { type: input.type });
    return toDto(row!);
  }

  async update(admin: AuthUser, id: string, input: Input) {
    await this.checkCoupon(input.couponCode);
    const [row] = await this.db
      .update(emailCampaigns)
      .set(this.columns(input))
      .where(and(eq(emailCampaigns.id, id), eq(emailCampaigns.status, 'draft')))
      .returning();
    if (!row) throw new BadRequestException('Only drafts can be edited');
    this.audit.log(admin, 'email_campaign.update', id);
    return toDto(row);
  }

  /** Copy of any campaign as a new draft (re-send a past one, or reuse it as a starting point). */
  async duplicate(admin: AuthUser, id: string) {
    const src = await this.get(id);
    const [row] = await this.db
      .insert(emailCampaigns)
      .values({
        ...messageOf(src),
        channel: src.channel,
        subject: src.subject,
        audience: src.audience,
        audienceSpec: specOf(src),
        createdBy: admin.id,
      })
      .returning();
    this.audit.log(admin, 'email_campaign.duplicate', row!.id, { from: id });
    return toDto(row!);
  }

  private columns(input: Input) {
    const spec: AudienceSpec = input.audienceSpec ?? legacyAudienceSpec(input.audience ?? 'all');
    return {
      type: input.type,
      subject: input.subject,
      preheader: input.preheader,
      heading: input.heading,
      body: input.body,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
      couponCode: input.couponCode,
      heroImageUrl: input.heroImageUrl,
      hi: input.hi,
      channel: input.channel,
      whatsappText: input.whatsappText,
      audience: spec.segment,
      audienceSpec: spec,
    };
  }

  async remove(admin: AuthUser, id: string) {
    const [row] = await this.db
      .delete(emailCampaigns)
      .where(and(eq(emailCampaigns.id, id), eq(emailCampaigns.status, 'draft')))
      .returning({ id: emailCampaigns.id });
    if (!row) throw new BadRequestException('Only drafts can be deleted');
    this.audit.log(admin, 'email_campaign.delete', id);
  }

  /** Sends one copy to the admin's own address (ignores opt-in and the cap so admins can always test). */
  async sendTest(admin: AuthUser, id: string, to: string[] = []) {
    const row = await this.get(id);
    return this.sendTestMessage(admin, messageOf(row), `campaign-test-${id}`, to, row.channel as NotificationChannel);
  }

  /**
   * Test of any message (campaign or automation), rendered with the admin's own data and sent to
   * them plus up to five teammates. A Hindi version, if any, gets its own test copy.
   */
  async sendTestMessage(admin: AuthUser, msg: NotificationMessage, key: string, extraTo: string[] = [], channel: NotificationChannel = 'email') {
    const [me] = await this.audience.members(eq(users.id, admin.id), 1);
    const wantsEmail = usesEmail(channel);
    if (wantsEmail && !me?.email) throw new BadRequestException('Your account has no verified email to send the test to');
    if (!me) throw new NotFoundException();
    let report: InvitationReportItem[] | undefined;
    if (msg.type === 'invitation_report') {
      report = (await this.audience.reports([me.id], REPORT_DAYS)).get(me.id);
      // No invitations of your own: show the sample numbers so the layout can still be checked.
      if (!report?.length) report = TEMPLATES['report.invitations'].sample.report!;
    }
    const locales: MailLocale[] = msg.hi ? ['en', 'hi'] : [me.locale];
    const sentTo: string[] = [];
    if (usesWhatsApp(channel)) {
      const template = this.notify.whatsappTemplate(msg.type);
      if (!template) this.checkChannel(msg.type, channel);
      if (!me.phone) throw new BadRequestException('Add a WhatsApp number to your own account to get WhatsApp tests');
      for (const locale of locales) {
        await this.wa.sendNotificationTemplate(me.phone, template!, this.notify.whatsappText(msg, { ...me, locale }, { report, reportDays: REPORT_DAYS }, locale));
      }
      sentTo.push(`WhatsApp ${me.phone}`);
    }
    if (!wantsEmail || !me.email) return { to: sentTo.join(', ') };
    const recipients = [...new Set([me.email.toLowerCase(), ...extraTo.map((e) => e.toLowerCase())])].slice(0, 6);
    const mails = locales.flatMap((locale) => {
      const mail = this.notify.outgoing(msg, { ...me, locale }, { tag: 'campaign_test' }, { report, reportDays: REPORT_DAYS });
      const subject = `[Test${msg.hi ? ` · ${locale.toUpperCase()}` : ''}] ${mail.subject}`;
      // Teammates get the admin's unsubscribe link in a test; drop it so nobody clicks it by accident.
      return recipients.map((to) => ({ ...mail, to, subject, headers: undefined }));
    });
    await this.mail.sendBatch(mails, `${key}-${Date.now()}`);
    return { to: [...recipients, ...sentTo].join(', ') };
  }

  /**
   * Locks the draft and hands it to the queue, now or at `scheduledAt`. The status flip makes a
   * double click harmless. The audience is counted again when sending actually starts.
   */
  async send(admin: AuthUser, id: string, scheduledAt?: string) {
    const row = await this.get(id);
    const when = scheduledAt ? new Date(scheduledAt) : null;
    if (when && when.getTime() < Date.now() + 60_000) throw new BadRequestException('Pick a time at least a minute from now');
    if (when && when.getTime() > Date.now() + 60 * 86_400_000) throw new BadRequestException('Schedule at most 60 days ahead');
    this.checkChannel(row.type as NotificationType, row.channel as NotificationChannel);
    const recipients = await this.db.$count(users, this.whereOf(row));
    if (!when && recipients === 0) throw new BadRequestException('Nobody in this audience can receive this message right now');

    const [locked] = await this.db
      .update(emailCampaigns)
      .set({ status: when ? 'scheduled' : 'sending', scheduledAt: when, recipientCount: recipients, sentCount: 0, failedCount: 0 })
      .where(and(eq(emailCampaigns.id, id), eq(emailCampaigns.status, 'draft')))
      .returning();
    if (!locked) throw new BadRequestException('This campaign was already sent or scheduled');
    // Job ids are unique per queue; a timestamp lets a cancelled campaign be scheduled again.
    try {
      await this.queue.add(
        'campaign',
        { type: 'campaign', campaignId: id },
        { jobId: `campaign-${id}-${Date.now()}`, delay: when ? when.getTime() - Date.now() : undefined, attempts: 5, backoff: { type: 'exponential', delay: 30_000 } },
      );
    } catch (err) {
      // No job will ever send it: back to a draft, so the admin can press Send again.
      await this.db.update(emailCampaigns).set({ status: 'draft', scheduledAt: null }).where(eq(emailCampaigns.id, id));
      throw err;
    }
    this.audit.log(admin, when ? 'email_campaign.schedule' : 'email_campaign.send', id, { recipients, scheduledAt, type: row.type });
    return toDto(locked);
  }

  /** Back to draft. The queued job sees the status and does nothing. */
  async cancel(admin: AuthUser, id: string) {
    const [row] = await this.db
      .update(emailCampaigns)
      .set({ status: 'draft', scheduledAt: null })
      .where(and(eq(emailCampaigns.id, id), eq(emailCampaigns.status, 'scheduled')))
      .returning();
    if (!row) throw new BadRequestException('Only scheduled campaigns can be cancelled');
    this.audit.log(admin, 'email_campaign.cancel', id);
    return toDto(row);
  }

  /**
   * Worker: walks the audience in id order, 100 users per Resend batch call. The cursor is saved
   * on the job after every batch, so a retry resumes where it stopped, and each batch has a stable
   * idempotency key, so a batch that did go out before a crash is not delivered twice. A failed
   * batch is queued again on its own instead of being lost.
   */
  async dispatch(job: Job<EmailJob>) {
    const data = job.data as Extract<EmailJob, { type: 'campaign' }>;
    // Deleted after being scheduled and cancelled: nothing to do.
    let [row] = await this.db.select().from(emailCampaigns).where(eq(emailCampaigns.id, data.campaignId));
    if (!row) return;
    if (row.status === 'scheduled' && !data.cursor) {
      const recipients = await this.db.$count(users, this.whereOf(row));
      [row] = (await this.db
        .update(emailCampaigns)
        .set({ status: 'sending', recipientCount: recipients })
        .where(and(eq(emailCampaigns.id, row.id), eq(emailCampaigns.status, 'scheduled')))
        .returning()) as [Row];
      if (!row) return; // cancelled in the meantime
    }
    if (row.status !== 'sending') return;
    const where = this.whereOf(row);
    const route = this.routeOf(row);
    let cursor = data.cursor;

    try {
      for (;;) {
        const batch = await this.audience.page(where, cursor, BATCH_LIMIT, route);
        if (batch.length === 0) break;
        const last = batch[batch.length - 1]!.id;

        if (!(await this.sendBatch(row, batch, `campaign-${row.id}-${last}`))) {
          await this.bump(row.id, { failed: batch.length });
          await this.queue.add(
            'campaign-batch',
            { type: 'campaign-batch', campaignId: row.id, userIds: batch.map((u) => u.id) },
            { jobId: `campaign-batch-${row.id}-${last}`, delay: RETRY_DELAY_MS, attempts: 3, backoff: { type: 'exponential', delay: RETRY_DELAY_MS } },
          );
        }
        cursor = last;
        await job.updateData({ ...data, cursor });
        if (batch.length < BATCH_LIMIT) break;
        await new Promise((r) => setTimeout(r, BATCH_PAUSE_MS));
      }
      const [done] = await this.db.select().from(emailCampaigns).where(eq(emailCampaigns.id, row.id));
      const status = done && done.sentCount === 0 && done.failedCount > 0 ? 'failed' : 'sent';
      await this.db.update(emailCampaigns).set({ status, sentAt: new Date() }).where(eq(emailCampaigns.id, row.id));
      this.logger.log(`Campaign ${row.id} finished: ${done?.sentCount ?? 0} sent, ${done?.failedCount ?? 0} failed (retrying)`);
    } catch (err) {
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.db.update(emailCampaigns).set({ status: 'failed' }).where(eq(emailCampaigns.id, row.id));
      }
      throw err;
    }
  }

  /** Worker: second chance for one failed batch. Throws so BullMQ backs off and tries again. */
  async retryBatch(job: Job<EmailJob>) {
    const data = job.data as Extract<EmailJob, { type: 'campaign-batch' }>;
    const [row] = await this.db.select().from(emailCampaigns).where(eq(emailCampaigns.id, data.campaignId));
    if (!row) return;
    // Re-check eligibility: someone may have unsubscribed since the first attempt.
    const batch = await this.audience.members(and(this.whereOf(row), inArray(users.id, data.userIds))!, BATCH_LIMIT, this.routeOf(row));
    const dropped = data.userIds.length - batch.length;
    let sent = 0;
    if (batch.length) {
      const r = await this.notify.sendBatch(messageOf(row), batch, `campaign-retry-${row.id}-${data.userIds.at(-1)}`, this.batchOpts(row));
      sent = r.sent.length;
      await this.bump(row.id, { skipped: r.skipped.length, waSent: r.whatsappSent, waFailed: r.whatsappFailed });
    }
    // Moved from "failed" to "sent"; people no longer eligible simply leave the failed count.
    await this.bump(row.id, { sent, failed: -(batch.length + dropped) });
  }

  private batchOpts(row: Row) {
    return { tag: 'campaign', tags: { campaign: row.id }, reportDays: REPORT_DAYS, skipQuiet: false };
  }

  private async sendBatch(row: Row, batch: AudienceMember[], key: string): Promise<boolean> {
    try {
      const r = await this.notify.sendBatch(messageOf(row), batch, key, this.batchOpts(row));
      await this.bump(row.id, { sent: r.sent.length, skipped: r.skipped.length, waSent: r.whatsappSent, waFailed: r.whatsappFailed });
      return true;
    } catch (err) {
      this.logger.error(`Campaign ${row.id} batch ${key} failed: ${(err as Error).message}`);
      return false;
    }
  }

  /**
   * Resend webhook → campaign stats. Each email counts once per event type (a person opening the
   * same mail five times is one open), deduped in Redis for 30 days.
   */
  async recordEvent(campaignId: string, stat: Stat, emailId: string) {
    if (!/^[0-9a-f-]{36}$/i.test(campaignId)) return;
    if (!(await this.firstEvent(emailId, stat))) return;
    const col = STAT_COLUMN[stat];
    await this.db.update(emailCampaigns).set({ [`${stat}Count`]: sql`${col} + 1` }).where(eq(emailCampaigns.id, campaignId));
  }

  /** True the first time this email reports this event (30-day memory). */
  async firstEvent(emailId: string, stat: string): Promise<boolean> {
    return !!(await this.redis.set(`mailevt:${emailId}:${stat}`, '1', 'EX', 30 * 86_400, 'NX'));
  }

  /** `skipped` = people with nothing to report (invitation reports): they leave the recipient count. */
  private bump(id: string, by: { sent?: number; failed?: number; skipped?: number; waSent?: number; waFailed?: number }) {
    return this.db
      .update(emailCampaigns)
      .set({
        sentCount: sql`${emailCampaigns.sentCount} + ${by.sent ?? 0}`,
        failedCount: sql`greatest(${emailCampaigns.failedCount} + ${by.failed ?? 0}, 0)`,
        recipientCount: sql`greatest(${emailCampaigns.recipientCount} - ${by.skipped ?? 0}, 0)`,
        whatsappSentCount: sql`${emailCampaigns.whatsappSentCount} + ${by.waSent ?? 0}`,
        whatsappFailedCount: sql`${emailCampaigns.whatsappFailedCount} + ${by.waFailed ?? 0}`,
      })
      .where(eq(emailCampaigns.id, id));
  }

  private async get(id: string): Promise<Row> {
    const [row] = await this.db.select().from(emailCampaigns).where(eq(emailCampaigns.id, id));
    if (!row) throw new NotFoundException('Campaign not found');
    return row;
  }

  async checkCoupon(code: string | null) {
    if (!code) return;
    const [c] = await this.db.select({ active: coupons.active }).from(coupons).where(eq(coupons.code, code));
    if (!c) throw new BadRequestException(`Coupon ${code} does not exist. Create it under Offers first.`);
    if (!c.active) throw new BadRequestException(`Coupon ${code} is switched off.`);
  }
}
