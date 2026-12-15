import {
  and,
  desc,
  emailAutomations,
  emailAutomationSends,
  eq,
  events,
  gte,
  inArray,
  isNull,
  sql,
  users,
  type Database,
  type SQL,
} from '@cardai/db';
import {
  DEFAULT_TIME_ZONE,
  notificationConsent,
  QUEUES,
  type AudienceSpec,
  type NotificationChannel,
  type AutomationTrigger,
  type AutomationTriggerConfig,
  type EmailAutomationDto,
  type EmailOverviewDto,
  type emailAutomationInputSchema,
  type NotificationType,
} from '@cardai/shared';
import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException, type OnApplicationBootstrap } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth.decorators.js';
import { AuditService } from '../audit/audit.service.js';
import { DB } from '../../infra/infra.module.js';
import { AudienceService } from './audience.service.js';
import { CampaignsService, messageOf } from './campaigns.service.js';
import type { EmailJob } from './mail.service.js';
import { BATCH_LIMIT } from './mail.transport.js';
import { istNow, weekKey } from './automation-time.js';
import { NotifyService, type EventContext } from './notify.service.js';

type Row = typeof emailAutomations.$inferSelect;
type Input = z.output<typeof emailAutomationInputSchema>;

const TICK_MS = 15 * 60_000;
/** Per automation per tick, so a big first run drains over a few ticks instead of one burst. */
const PER_RUN = 500;
/** Catch-up window for date-based triggers: a worker that was down for a day still sends. */
const CATCH_UP_DAYS = 3;
const BATCH_PAUSE_MS = 600;

const toDto = (r: Row, sent7d = 0): EmailAutomationDto => ({
  id: r.id,
  name: r.name,
  type: r.type as NotificationType,
  trigger: r.trigger as AutomationTrigger,
  config: r.config,
  audience: r.audience,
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
  active: r.active,
  sentCount: r.sentCount,
  deliveredCount: r.deliveredCount,
  openedCount: r.openedCount,
  clickedCount: r.clickedCount,
  sent7d,
  lastRunAt: r.lastRunAt?.toISOString() ?? null,
  lastSentAt: r.lastSentAt?.toISOString() ?? null,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});



/** Date- and event-based automations only send between these IST hours. */
const SEND_FROM_HOUR = 9;
const SEND_UNTIL_HOUR = 21;

/** Days of data an invitation report covers for a cadence. */
const reportDaysFor = (c: AutomationTriggerConfig) => (c.cadence === 'daily' ? 1 : c.cadence === 'monthly' ? 30 : 7);

interface Candidate {
  userId: string;
  period: string;
  event?: EventContext;
}

/**
 * Admin-defined automatic emails. One BullMQ job scheduler ticks every 15 minutes (a single
 * scheduler, safe with several API instances). For each active automation it finds who is due,
 * claims them in `email_automation_sends` (automation × person × period, unique) and only then
 * sends, so nobody gets the same automation twice for one period even if two ticks overlap. A
 * batch the provider rejects releases its claims and is picked up again on the next tick.
 */
@Injectable()
export class AutomationsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AutomationsService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly audience: AudienceService,
    private readonly notify: NotifyService,
    private readonly campaigns: CampaignsService,
    @InjectQueue(QUEUES.email) private readonly queue: Queue<EmailJob>,
    private readonly audit: AuditService,
  ) {}

  async onApplicationBootstrap() {
    try {
      await this.queue.upsertJobScheduler('automations-tick', { every: TICK_MS }, { name: 'automations', data: { type: 'automations' }, opts: { attempts: 1 } });
    } catch (err) {
      this.logger.warn(`Could not set up the email automation schedule: ${(err as Error).message}`);
    }
  }

  // ---------- Admin CRUD ----------

  async list(): Promise<EmailAutomationDto[]> {
    const [rows, recent] = await Promise.all([
      this.db.select().from(emailAutomations).orderBy(desc(emailAutomations.active), desc(emailAutomations.updatedAt)),
      this.db
        .select({ id: emailAutomationSends.automationId, n: sql<number>`count(*)::int` })
        .from(emailAutomationSends)
        .where(gte(emailAutomationSends.createdAt, sql`now() - interval '7 days'`))
        .groupBy(emailAutomationSends.automationId),
    ]);
    const by = new Map(recent.map((r) => [r.id, Number(r.n)]));
    return rows.map((r) => toDto(r, by.get(r.id) ?? 0));
  }

  async get(id: string): Promise<Row> {
    const [row] = await this.db.select().from(emailAutomations).where(eq(emailAutomations.id, id));
    if (!row) throw new NotFoundException('Automation not found');
    return row;
  }

  async create(admin: AuthUser, input: Input) {
    await this.campaigns.checkCoupon(input.couponCode);
    if (input.active) this.campaigns.checkChannel(input.type, input.channel);
    const [row] = await this.db
      .insert(emailAutomations)
      .values({ ...this.columns(input), createdBy: admin.id })
      .returning();
    this.audit.log(admin, 'email_automation.create', row!.id, { trigger: input.trigger, active: input.active });
    return toDto(row!);
  }

  async update(admin: AuthUser, id: string, input: Input) {
    await this.campaigns.checkCoupon(input.couponCode);
    if (input.active) this.campaigns.checkChannel(input.type, input.channel);
    const [row] = await this.db
      .update(emailAutomations)
      .set({ ...this.columns(input), updatedAt: new Date() })
      .where(eq(emailAutomations.id, id))
      .returning();
    if (!row) throw new NotFoundException('Automation not found');
    this.audit.log(admin, 'email_automation.update', id, { active: input.active });
    return toDto(row);
  }

  async setActive(admin: AuthUser, id: string, active: boolean) {
    if (active) {
      const cur = await this.get(id);
      this.campaigns.checkChannel(cur.type as NotificationType, cur.channel as NotificationChannel);
    }
    const [row] = await this.db.update(emailAutomations).set({ active, updatedAt: new Date() }).where(eq(emailAutomations.id, id)).returning();
    if (!row) throw new NotFoundException('Automation not found');
    this.audit.log(admin, active ? 'email_automation.on' : 'email_automation.off', id);
    return toDto(row);
  }

  async remove(admin: AuthUser, id: string) {
    const [row] = await this.db.delete(emailAutomations).where(eq(emailAutomations.id, id)).returning({ id: emailAutomations.id });
    if (!row) throw new NotFoundException('Automation not found');
    this.audit.log(admin, 'email_automation.delete', id);
  }

  private columns(input: Input) {
    return {
      name: input.name,
      type: input.type,
      trigger: input.trigger,
      config: input.config as AutomationTriggerConfig,
      audience: input.audience as AudienceSpec,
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
      active: input.active,
    };
  }

  async test(admin: AuthUser, id: string, to: string[] = []) {
    const row = await this.get(id);
    return this.campaigns.sendTestMessage(admin, messageOf(row), `automation-test-${id}`, to, row.channel as NotificationChannel);
  }

  /** Resend webhook → automation stats (unique per email and event, deduped by the caller). */
  async recordEvent(automationId: string, stat: 'delivered' | 'opened' | 'clicked') {
    if (!/^[0-9a-f-]{36}$/i.test(automationId)) return;
    const col = { delivered: emailAutomations.deliveredCount, opened: emailAutomations.openedCount, clicked: emailAutomations.clickedCount }[stat];
    await this.db.update(emailAutomations).set({ [`${stat}Count`]: sql`${col} + 1` }).where(eq(emailAutomations.id, automationId));
  }

  /** Queue one run of this automation now (skips the "which hour" check of schedules, not the per-period dedupe). */
  async runNow(admin: AuthUser, id: string) {
    const row = await this.get(id);
    if (!row.active) throw new BadRequestException('Switch the automation on first');
    await this.queue.add('automations', { type: 'automations', automationId: id }, { jobId: `automation-run-${id}-${Date.now()}`, attempts: 1 });
    this.audit.log(admin, 'email_automation.run', id);
    return { queued: true };
  }

  /** Who got it lately. */
  async recent(id: string) {
    const rows = await this.db
      .select({ email: users.email, name: users.name, period: emailAutomationSends.period, at: emailAutomationSends.createdAt })
      .from(emailAutomationSends)
      .innerJoin(users, eq(users.id, emailAutomationSends.userId))
      .where(eq(emailAutomationSends.automationId, id))
      .orderBy(desc(emailAutomationSends.createdAt))
      .limit(50);
    return rows.map((r) => ({ email: r.email, name: r.name, period: r.period, at: r.at.toISOString() }));
  }

  /** How many would get it on the next run (people currently due). */
  async dueCount(id: string) {
    const row = await this.get(id);
    return { count: (await this.candidates(row, true, 5000)).length };
  }

  // ---------- Overview ----------

  async overview(): Promise<EmailOverviewDto> {
    const r = (
      await this.db.execute(sql`
        select
          (select count(*) from users u where u.email is not null and u.email_verified_at is not null and u.disabled_at is null
             and not exists (select 1 from email_suppressions s where s.email = lower(u.email)))::int as reachable,
          (select count(*) from users u where u.email_verified_at is not null and u.disabled_at is null and u.marketing_emails)::int as offers,
          (select count(*) from users u where u.email_verified_at is not null and u.disabled_at is null and u.product_emails)::int as updates,
          (select count(*) from email_suppressions)::int as suppressed,
          (select count(*) from users u where u.phone is not null and u.disabled_at is null and u.whatsapp_updates)::int as wa_reachable,
          (select count(*) from email_campaigns c where c.sent_at >= now() - interval '30 days')::int as campaigns30,
          (select coalesce(sum(sent_count), 0) from email_campaigns c where c.sent_at >= now() - interval '30 days')::int as campaign_sent30,
          (select coalesce(sum(greatest(delivered_count, 0)), 0) from email_campaigns c where c.sent_at >= now() - interval '30 days')::int as delivered30,
          (select coalesce(sum(opened_count), 0) from email_campaigns c where c.sent_at >= now() - interval '30 days')::int as opened30,
          (select coalesce(sum(clicked_count), 0) from email_campaigns c where c.sent_at >= now() - interval '30 days')::int as clicked30,
          (select count(*) from email_automations a where a.active)::int as automations,
          (select count(*) from email_automation_sends s where s.created_at >= now() - interval '30 days')::int as auto_sent30
      `)
    ).rows[0] as Record<string, number>;
    const base = Number(r.delivered30) || Number(r.campaign_sent30);
    return {
      reachable: Number(r.reachable),
      offersOptedIn: Number(r.offers),
      updatesOptedIn: Number(r.updates),
      suppressed: Number(r.suppressed),
      whatsappReachable: Number(r.wa_reachable),
      whatsappConfigured: { updates: !!this.notify.whatsappTemplate('update'), marketing: !!this.notify.whatsappTemplate('offer') },
      sent30d: Number(r.campaign_sent30) + Number(r.auto_sent30),
      campaigns30d: Number(r.campaigns30),
      automationsActive: Number(r.automations),
      automationSent30d: Number(r.auto_sent30),
      openRate30d: base ? Number(r.opened30) / base : null,
      clickRate30d: base ? Number(r.clicked30) / base : null,
    };
  }

  // ---------- Worker ----------

  /** One tick: every active automation that is due (or just `automationId`, forced). */
  async run(automationId?: string) {
    const rows = await this.db
      .select()
      .from(emailAutomations)
      .where(automationId ? eq(emailAutomations.id, automationId) : eq(emailAutomations.active, true));
    for (const row of rows) {
      if (!row.active) continue;
      try {
        const n = await this.process(row, !!automationId);
        if (n) this.logger.log(`Automation "${row.name}" sent ${n}`);
      } catch (err) {
        this.logger.error(`Automation ${row.id} failed: ${(err as Error).message}`);
      } finally {
        await this.db.update(emailAutomations).set({ lastRunAt: new Date() }).where(eq(emailAutomations.id, row.id));
      }
    }
  }

  private async process(row: Row, force: boolean): Promise<number> {
    const due = await this.candidates(row, force, PER_RUN);
    if (!due.length) return 0;

    // Claim first: the unique key makes a parallel tick or a retry skip these people.
    const claimed = await this.db
      .insert(emailAutomationSends)
      .values(due.map((c) => ({ automationId: row.id, userId: c.userId, period: c.period })))
      .onConflictDoNothing()
      .returning({ userId: emailAutomationSends.userId, period: emailAutomationSends.period });
    if (!claimed.length) return 0;
    const keyOf = (c: { userId: string; period: string }) => `${c.userId}|${c.period}`;
    const mine = new Set(claimed.map(keyOf));
    const work = due.filter((c) => mine.has(keyOf(c)));

    const msg = messageOf(row);
    const reportDays = row.trigger === 'recurring' ? reportDaysFor(row.config) : 7;
    let sent = 0;
    let waSent = 0;
    for (let i = 0; i < work.length; i += BATCH_LIMIT) {
      const slice = work.slice(i, i + BATCH_LIMIT);
      // A host with several invitations in the window gets one mail per invitation: send them in
      // rounds where each person appears once, so each mail carries its own invitation.
      const rounds: Candidate[][] = [];
      for (const c of slice) {
        let round = rounds.find((r) => !r.some((x) => x.userId === c.userId));
        if (!round) rounds.push((round = []));
        round.push(c);
      }
      for (const group of rounds) {
        const r = await this.sendGroup(row, msg, group, reportDays);
        sent += r.sent;
        waSent += r.whatsapp;
      }
      if (i + BATCH_LIMIT < work.length) await new Promise((r) => setTimeout(r, BATCH_PAUSE_MS));
    }
    if (sent) {
      await this.db
        .update(emailAutomations)
        .set({ sentCount: sql`${emailAutomations.sentCount} + ${sent}`, whatsappSentCount: sql`${emailAutomations.whatsappSentCount} + ${waSent}`, lastSentAt: new Date() })
        .where(eq(emailAutomations.id, row.id));
    }
    return sent;
  }

  private async sendGroup(row: Row, msg: ReturnType<typeof messageOf>, group: Candidate[], reportDays: number): Promise<{ sent: number; whatsapp: number }> {
    const route = this.audience.routes(row.type as NotificationType, row.channel as NotificationChannel);
    const members = await this.audience.members(inArray(users.id, group.map((c) => c.userId)), BATCH_LIMIT, route);
    const byId = new Map(members.map((m) => [m.id, m]));
    const ordered = group.map((c) => byId.get(c.userId)).filter((m) => !!m);
    const evs = new Map(group.filter((c) => c.event).map((c) => [c.userId, c.event!]));
    try {
      const r = await this.notify.sendBatch(msg, ordered, `automation-${row.id}-${group[0]!.period}-${group.at(-1)!.userId}`, {
        tag: 'automation',
        tags: { automation: row.id },
        reportDays,
        skipQuiet: !!row.config.skipQuiet,
        events: evs,
      });
      // Not reachable on any channel any more (unsubscribed since): free the claim for later.
      if (msg.type !== 'invitation_report') {
        const skipped = new Set(r.skipped);
        await this.releaseClaims(row.id, group.filter((c) => skipped.has(c.userId)));
      }
      return { sent: r.sent.length, whatsapp: r.whatsappSent };
    } catch (err) {
      // Release the claims so the next tick tries these people again.
      this.logger.error(`Automation ${row.id} batch failed, will retry: ${(err as Error).message}`);
      await this.releaseClaims(row.id, group);
      return { sent: 0, whatsapp: 0 };
    }
  }

  /** Forgets that these people were mailed for this period, so a later tick may try again. */
  private async releaseClaims(automationId: string, claims: Candidate[]): Promise<void> {
    const byPeriod = new Map<string, string[]>();
    for (const c of claims) byPeriod.set(c.period, [...(byPeriod.get(c.period) ?? []), c.userId]);
    for (const [period, userIds] of byPeriod) {
      await this.db
        .delete(emailAutomationSends)
        .where(and(eq(emailAutomationSends.automationId, automationId), eq(emailAutomationSends.period, period), inArray(emailAutomationSends.userId, userIds)));
    }
  }

  /** People (and, for event triggers, invitations) this automation should mail now. */
  private async candidates(row: Row, force: boolean, limit: number): Promise<Candidate[]> {
    const type = row.type as NotificationType;
    const base = this.audience.where(row.audience, type, row.channel as NotificationChannel);
    const c = row.config;
    const days = Math.max(0, c.days ?? 0);
    const notSent = (period: SQL) =>
      sql`not exists (select 1 from email_automation_sends s where s.automation_id = ${row.id} and s.user_id = ${users.id} and s.period = ${period})`;
    // Inbox fatigue: one automated email per person per day across all automations (service
    // notices are exempt, they must always get through).
    const rested =
      notificationConsent(type) === 'service'
        ? sql`true`
        : sql`not exists (select 1 from email_automation_sends s2 where s2.user_id = ${users.id} and s2.automation_id <> ${row.id} and s2.created_at > now() - interval '20 hours')`;
    if (!force && row.trigger !== 'recurring') {
      const h = istNow().hour;
      if (h < SEND_FROM_HOUR || h >= SEND_UNTIL_HOUR) return [];
    }
    const window = (col: SQL, d: number) =>
      sql`${col} <= now() - make_interval(days => ${d}) and ${col} > now() - make_interval(days => ${d + CATCH_UP_DAYS})`;

    const userLevel = async (cond: SQL, period: SQL) => {
      const rows = await this.db
        .select({ userId: users.id, period: sql<string>`${period}` })
        .from(users)
        .where(and(base, rested, cond, notSent(period)))
        .limit(limit);
      return rows.map((r) => ({ userId: r.userId, period: String(r.period) }));
    };

    switch (row.trigger as AutomationTrigger) {
      case 'recurring': {
        const now = istNow();
        if (!force) {
          if (now.hour < (c.hour ?? 10)) return [];
          if (c.cadence === 'weekly' && now.weekday !== (c.weekday ?? 1)) return [];
          if (c.cadence === 'monthly' && now.monthday !== (c.monthday ?? 1)) return [];
        }
        // Weekly runs forced on another day still count as this week's.
        const period = c.cadence === 'monthly' ? `m:${now.date.slice(0, 7)}` : c.cadence === 'weekly' ? `w:${weekKey(now.date)}` : `d:${now.date}`;
        return userLevel(sql`true`, sql`${period}::text`);
      }
      case 'signup':
        return userLevel(window(sql`${users.createdAt}`, days), sql`'once'::text`);
      case 'inactive': {
        const last = sql`coalesce(${users.lastSeenAt}, ${users.createdAt})`;
        // A new quiet spell (they came back, then went quiet again) gets a new period.
        return userLevel(
          sql`${last} <= now() - make_interval(days => ${Math.max(days, 1)}) and ${last} > now() - make_interval(days => ${Math.max(days, 1) + 7})`,
          sql`'i:' || to_char(${last} at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`,
        );
      }
      case 'first_purchase': {
        const first = sql`(select min(o.paid_at) from orders o where o.user_id = ${users.id} and o.status = 'paid')`;
        return userLevel(window(first, days), sql`'once'::text`);
      }
      case 'event_upcoming':
      case 'event_finished': {
        const upcoming = row.trigger === 'event_upcoming';
        const at = upcoming
          ? sql`(select min(f.starts_at) from event_functions f where f.event_id = ${events.id})`
          : sql`(select max(coalesce(f.ends_at, f.starts_at)) from event_functions f where f.event_id = ${events.id})`;
        const period = sql`'e:' || ${events.id}::text`;
        const rows = await this.db
          .select({ userId: users.id, eventId: events.id, title: events.title, timezone: sql<string>`coalesce(${events.settings} ->> 'timezone', ${DEFAULT_TIME_ZONE})`, at: sql<string | Date>`${at}`, period: sql<string>`${period}` })
          .from(events)
          .innerJoin(users, eq(users.id, events.userId))
          .where(
            and(
              base,
              rested,
              isNull(events.deletedAt),
              isNull(events.suspendedAt),
              eq(events.status, 'published'),
              upcoming ? sql`${at} > now() and ${at} <= now() + make_interval(days => ${Math.max(days, 1)})` : window(at, days),
              notSent(period),
            ),
          )
          .limit(limit);
        return rows.map((r) => ({
          userId: r.userId,
          period: String(r.period),
          event: { eventId: r.eventId, eventTitle: r.title, eventAt: r.at ? new Date(r.at) : null, timezone: r.timezone },
        }));
      }
    }
    return [];
  }
}

