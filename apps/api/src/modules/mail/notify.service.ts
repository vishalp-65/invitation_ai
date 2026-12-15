import { fillVariables, notificationConsent, type InvitationReportItem, type MessageTranslation, type NotificationType } from '@cardai/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { REDIS, type Redis } from '../../infra/infra.module.js';
import { WhatsAppClient } from '../whatsapp/whatsapp.client.js';
import { flattenForTemplate, markdownToWhatsApp, reportLine, reportVars } from './whatsapp-text.js';
import { AudienceService, type AudienceMember } from './audience.service.js';
import { MailService } from './mail.service.js';
import type { OutgoingMail } from './mail.transport.js';
import { renderMail, type MailLocale, type NotificationProps } from './templates/index.js';

/** The admin-written part of a notification (campaign row or automation row). */
export interface NotificationMessage {
  type: NotificationType;
  subject: string;
  preheader: string | null;
  heading: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  couponCode: string | null;
  heroImageUrl: string | null;
  /** Hindi version for people whose language is Hindi. */
  hi?: MessageTranslation | null;
  /** WhatsApp text; empty = built from the heading, body and button. */
  whatsappText?: string | null;
}

export interface BatchResult {
  /** People reached on at least one channel. */
  sent: string[];
  skipped: string[];
  whatsappSent: number;
  whatsappFailed: number;
}

/** Per-recipient context from event-based automations. */
export interface EventContext {
  eventId: string;
  eventTitle: string;
  eventAt: Date | null;
  /** The event's own zone, so the mail names the right day. */
  timezone: string;
}

export interface BatchOptions {
  tag: string;
  tags?: Record<string, string>;
  /** invitation_report: the report window in days. */
  reportDays?: number;
  /** invitation_report: skip hosts with no views, wishes or replies at all in the window. */
  skipQuiet?: boolean;
  events?: Map<string, EventContext>;
}

const DAY = 86_400_000;
const eventDay = (at: Date, timeZone: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(at);

/**
 * Turns one admin message into personalised mails: `{{variables}}`, the recipient's language for
 * the frame, the right unsubscribe link and sender for the type's consent, and (for invitation
 * reports) that host's own numbers. Used by campaigns, automations, tests and previews.
 */
@Injectable()
export class NotifyService {
  private readonly logger = new Logger(NotifyService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly mail: MailService,
    private readonly audience: AudienceService,
    private readonly wa: WhatsAppClient,
  ) {}

  /** Approved template for a type's consent (offers use the MARKETING one), or null when not set up. */
  whatsappTemplate(type: NotificationType): string | null {
    if (!this.wa.configured) return null;
    return (notificationConsent(type) === 'marketing' ? this.env.WHATSAPP_MARKETING_TEMPLATE : this.env.WHATSAPP_UPDATE_TEMPLATE) ?? null;
  }

  vars(m: Pick<AudienceMember, 'name' | 'email' | 'paid' | 'invitationCount' | 'latestInvitation'>, ev?: EventContext, report?: InvitationReportItem[] | null) {
    const base = this.env.APP_URL.replace(/\/+$/, '');
    const daysTo = ev?.eventAt ? Math.max(0, Math.ceil((ev.eventAt.getTime() - Date.now()) / DAY)) : null;
    return {
      firstName: m.name?.trim().split(/\s+/)[0] ?? null,
      name: m.name,
      email: m.email,
      plan: m.paid ? 'Paid' : 'Free',
      invitationCount: m.invitationCount,
      latestInvitation: m.latestInvitation,
      eventTitle: ev?.eventTitle ?? m.latestInvitation,
      eventDate: ev?.eventAt ? eventDay(ev.eventAt, ev.timezone) : null,
      daysToEvent: daysTo,
      eventLink: ev ? `${base}/dashboard/events/${ev.eventId}` : `${base}/dashboard`,
      appUrl: base,
      ...reportVars(report),
    };
  }

  /** Message with variables filled in, as template props, in the reader's language when there is a version for it. */
  props(msg: NotificationMessage, m: AudienceMember, extra: { report?: InvitationReportItem[]; reportDays?: number; event?: EventContext } = {}, locale: MailLocale = m.locale): NotificationProps {
    const v = this.vars(m, extra.event, extra.report);
    const f = (s: string) => fillVariables(s, v);
    const fo = (s: string | null) => (s ? f(s) : null);
    const t = locale === 'hi' && msg.hi ? msg.hi : null;
    return {
      name: m.name,
      type: msg.type,
      subject: f(t?.subject ?? msg.subject),
      preheader: fo(t ? t.preheader : msg.preheader),
      heading: f(t?.heading ?? msg.heading),
      body: f(t?.body ?? msg.body),
      ctaLabel: fo(t?.ctaLabel ?? msg.ctaLabel),
      ctaUrl: fo(msg.ctaUrl),
      couponCode: msg.couponCode,
      heroImageUrl: msg.heroImageUrl,
      report: extra.report ?? null,
      reportDays: extra.reportDays ?? null,
    };
  }

  render(msg: NotificationMessage, m: AudienceMember, extra: Parameters<NotifyService['props']>[2] = {}, locale?: MailLocale) {
    const consent = notificationConsent(msg.type);
    const unsub = consent === 'service' ? undefined : this.mail.unsubscribeLinks(m.id, consent === 'updates' ? 'updates' : 'offers').page;
    const lang = locale ?? m.locale;
    return renderMail('campaign', this.props(msg, m, extra, lang), this.mail.ctx(lang, unsub));
  }

  /**
   * The one-line WhatsApp message for a person: the admin's WhatsApp text (or one built from the
   * heading, body and button), variables filled, and the host's numbers for reports. The way out
   * ("Reply STOP to opt out") is the template's footer, so it is not repeated here.
   */
  whatsappText(msg: NotificationMessage, m: AudienceMember, extra: Parameters<NotifyService['props']>[2] = {}, locale: MailLocale = m.locale): string {
    const base = this.env.APP_URL.replace(/\/+$/, '');
    const hi = locale === 'hi' && !!msg.hi;
    const p = this.props(msg, m, extra, locale);
    const own = (hi ? msg.hi?.whatsappText : msg.whatsappText)?.trim();
    const v = this.vars(m, extra.event, extra.report);
    const parts: string[] = [];
    if (own) {
      parts.push(markdownToWhatsApp(fillVariables(own, v), base));
    } else {
      parts.push(`*${p.heading}*`, markdownToWhatsApp(p.body, base));
      if (p.couponCode) parts.push(hi ? `कोड: *${p.couponCode}*` : `Code: *${p.couponCode}*`);
      if (p.ctaUrl) {
        const url = p.ctaUrl.startsWith('/') ? `${base}${p.ctaUrl}` : p.ctaUrl;
        parts.push(p.ctaLabel ? `${p.ctaLabel}: ${url}` : url);
      }
    }
    if (msg.type === 'invitation_report' && extra.report?.length) parts.push(reportLine(extra.report, hi));
    return flattenForTemplate(parts.join(' '), 1000);
  }

  outgoing(msg: NotificationMessage, m: AudienceMember, opts: BatchOptions, extra: Parameters<NotifyService['props']>[2] = {}): OutgoingMail {
    const consent = notificationConsent(msg.type);
    const r = this.render(msg, m, extra);
    if (!m.email) throw new Error(`Member ${m.id} has no email`);
    return {
      to: m.email,
      subject: r.subject,
      html: r.html,
      text: r.text,
      tag: opts.tag,
      tags: opts.tags,
      from: consent === 'marketing' ? this.env.EMAIL_FROM_MARKETING : undefined,
      headers: consent === 'service' ? undefined : this.mail.unsubscribeHeaders(m.id, consent === 'updates' ? 'updates' : 'offers'),
    };
  }

  /**
   * Renders and sends one batch (≤ 100). Returns who was mailed and who was skipped (no report to
   * show). Throws if the provider call fails so callers can retry the batch.
   */
  async sendBatch(msg: NotificationMessage, members: AudienceMember[], key: string, opts: BatchOptions): Promise<BatchResult> {
    const isReport = msg.type === 'invitation_report';
    const days = opts.reportDays ?? 7;
    const reports = isReport ? await this.audience.reports(members.map((m) => m.id), days) : null;
    const mails: OutgoingMail[] = [];
    const wa: Array<{ m: AudienceMember; text: string }> = [];
    const sent: string[] = [];
    const skipped: string[] = [];
    const template = this.whatsappTemplate(msg.type);
    for (const m of members) {
      const report = reports?.get(m.id);
      if (isReport) {
        const quiet = !report?.some((r) => r.periodViews + r.newWishes + r.attending + r.declined + r.maybe > 0);
        if (!report?.length || (opts.skipQuiet && quiet)) {
          skipped.push(m.id);
          continue;
        }
      }
      const extra = { report, reportDays: days, event: opts.events?.get(m.id) };
      const byEmail = m.viaEmail && !!m.email;
      const byWa = m.viaWhatsApp && !!m.phone && !!template;
      if (!byEmail && !byWa) {
        skipped.push(m.id);
        continue;
      }
      if (byEmail) mails.push(this.outgoing(msg, m, opts, extra));
      if (byWa) wa.push({ m, text: this.whatsappText(msg, m, extra) });
      sent.push(m.id);
    }
    // Email first: if the provider call throws, the caller retries the whole batch and no
    // WhatsApp message has gone out yet.
    if (mails.length) await this.mail.sendBatch(mails, key);
    const { ok, failed } = await this.sendWhatsApp(template, wa, key);
    if (notificationConsent(msg.type) === 'marketing') await this.mail.markMarketed(sent);
    return { sent, skipped, whatsappSent: ok, whatsappFailed: failed };
  }

  /**
   * WhatsApp sends, 8 at a time (well under Cloud API throughput). Each person is claimed in Redis
   * for the batch key first, so a retried batch never messages anyone twice. Failures are counted,
   * not retried: a number that cannot get templates now will not get them in three minutes.
   */
  private async sendWhatsApp(template: string | null, items: Array<{ m: AudienceMember; text: string }>, key: string) {
    let ok = 0;
    let failed = 0;
    if (!template || !items.length) return { ok, failed };
    for (let i = 0; i < items.length; i += 8) {
      await Promise.all(
        items.slice(i, i + 8).map(async ({ m, text }) => {
          const claimed = await this.redis.set(`wa-notify:${key}:${m.id}`, '1', 'EX', 7 * 86_400, 'NX');
          if (!claimed) return;
          try {
            await this.wa.sendNotificationTemplate(m.phone!, template, text);
            ok++;
          } catch (err) {
            failed++;
            this.logger.warn(`WhatsApp notification to ${m.id} failed: ${(err as Error).message}`);
          }
        }),
      );
    }
    return { ok, failed };
  }
}
