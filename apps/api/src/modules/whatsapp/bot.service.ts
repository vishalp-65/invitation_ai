import { BUILTIN_TEMPLATES, EVENT_TYPES, faithOf, getEventType, LANGUAGES, templateFaithClash, templateSupportsEvent, type EventTypeId, type LanguageCode } from '@cardai/shared';
import { and, desc, eq, events, ne, users, type Database } from '@cardai/db';
import { ForbiddenException, HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import { bumpCounter } from '../../common/redis.js';
import { ENV, type Env } from '../../config/env.js';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { GuestsService } from '../guests/guests.service.js';
import { ShortLinksService } from '../short-links/short-links.service.js';
import { AiService } from '../ai/ai.service.js';
import { AuthService } from '../auth/auth.service.js';
import { EventsService } from '../events/events.service.js';
import { RendersService } from '../renders/renders.service.js';
import { WhatsAppClient } from './whatsapp.client.js';

/** Replies that turn off Noyta's WhatsApp notifications. */
const STOP_WORDS = new Set(['stop', 'unsubscribe', 'stop all', 'opt out', 'बंद', 'बंद करें', 'रोकें']);

/** Conversation state per phone, kept in Redis for 24h (WhatsApp session window). */
interface BotState {
  step: 'type' | 'details' | 'language' | 'confirm' | 'done';
  eventType?: EventTypeId;
  language?: LanguageCode;
  details?: string;
  eventId?: string;
}

export interface InboundMessage {
  from: string; // E.164 without "+"
  type: 'text' | 'interactive' | 'audio' | 'other';
  text?: string;
  replyId?: string;
  audioId?: string;
}

const QUICK_TYPES: EventTypeId[] = ['wedding', 'birthday', 'griha-pravesh', 'engagement', 'puja', 'anniversary', 'baby-shower', 'mundan', 'shop-opening', 'other'];
/** Host commands, typed or tapped. Anything else falls through to the card-making flow. */
const HOST_WORDS: Record<'status' | 'remind' | 'host', string[]> = {
  status: ['status', 'rsvp', 'rsvps', 'count', 'guests', 'स्थिति', 'मेहमान', 'गिनती'],
  remind: ['remind', 'reminder', 'reminders', 'याद', 'रिमाइंडर'],
  host: ['menu', 'help', 'मेनू', 'मदद'],
};
export function hostCommand(text: string, replyId?: string): 'status' | 'remind' | 'host' | 'new' | null {
  if (replyId === 'host:status') return 'status';
  if (replyId === 'host:remind') return 'remind';
  if (replyId === 'host:new') return 'new';
  const t = text.trim().toLowerCase();
  for (const [cmd, words] of Object.entries(HOST_WORDS)) if (words.includes(t)) return cmd as 'status' | 'remind' | 'host';
  return null;
}

/**
 * Anyone with the number can message the bot, so each phone has an hourly allowance: every message
 * costs a reply, and every voice note an AI transcription.
 */
const MAX_MESSAGES_PER_HOUR = 60;
const MAX_VOICE_PER_HOUR = 10;
/** How long one card may take to write before another tap may start it again. */
const MAKING_TTL_SEC = 180;

/** The AI's date and time (free text) as an India-time start; anything unreadable gets a default. */
export function functionStart(date: string | null, time: string | null, now = Date.now()): string {
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : new Date(now + 14 * 86_400_000).toISOString().slice(0, 10);
  return `${day}T${time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '18:00'}:00+05:30`;
}

const QUICK_LANGS: LanguageCode[] = ['hi', 'en', 'mr', 'gu', 'ta', 'te', 'bn', 'kn', 'pa', 'ml'];

/**
 * WhatsApp-first creation flow for users who never open a website:
 * pick event → describe it in one message (text or voice, any language) → pick language → get a card.
 */
@Injectable()
export class BotService {
  private readonly logger = new Logger(BotService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(DB) private readonly db: Database,
    private readonly wa: WhatsAppClient,
    private readonly auth: AuthService,
    private readonly ai: AiService,
    private readonly events: EventsService,
    private readonly renders: RendersService,
    private readonly guests: GuestsService,
    private readonly entitlements: EntitlementsService,
    private readonly links: ShortLinksService,
  ) {}

  private key(phone: string) {
    return `bot:${phone}`;
  }

  private async load(phone: string): Promise<BotState | null> {
    const raw = await this.redis.get(this.key(phone));
    return raw ? (JSON.parse(raw) as BotState) : null;
  }

  private save(phone: string, state: BotState) {
    return this.redis.set(this.key(phone), JSON.stringify(state), 'EX', 24 * 3600);
  }

  async handle(msg: InboundMessage): Promise<void> {
    const phone = `+${msg.from}`;
    try {
      let text = msg.text?.trim() ?? '';
      // Opt-out from Noyta's own WhatsApp notifications (offers, updates, reports, notices): always heard.
      if (STOP_WORDS.has(text.toLowerCase())) return await this.optOut(phone);
      if (!(await this.allowed(phone, msg.type))) return;
      if (msg.type === 'audio' && msg.audioId) {
        const media = await this.wa.downloadMedia(msg.audioId);
        text = await this.ai.transcribe(media.buffer, media.mimeType.includes('ogg') ? 'ogg' : 'mp3', phone);
      }
      const state = await this.load(phone);
      const lower = text.toLowerCase();

      if (lower === 'start') await this.optIn(phone);

      // Hosts who already have invitations can check RSVPs and send reminders right here.
      const cmd = hostCommand(text, msg.replyId);
      if (cmd === 'new') return await this.askType(phone);
      if (cmd && (!state || state.step === 'done' || state.step === 'confirm' || state.step === 'type')) {
        const host = await this.hostEvent(phone);
        if (host) return await this.onHost(phone, cmd, host);
      }

      if (!state || ['hi', 'hello', 'namaste', 'start', 'menu', 'नमस्ते'].includes(lower) || msg.replyId === 'restart') {
        return await this.askType(phone);
      }
      switch (state.step) {
        case 'type':
          return await this.onType(phone, msg.replyId);
        case 'details':
          return await this.onDetails(phone, state, text);
        case 'language':
          return await this.onLanguage(phone, state, msg.replyId);
        case 'confirm':
          return await this.onConfirm(phone, state, msg.replyId);
        default:
          return await this.askType(phone);
      }
    } catch (err) {
      // Said on purpose for the person (daily AI limit, sign-ups paused…): pass it on as it is.
      if (err instanceof HttpException && (err.getStatus() === 429 || err.getStatus() === 503)) {
        await this.wa.sendText(phone, err.message).catch(() => undefined);
        return;
      }
      this.logger.error({ err }, 'bot failure');
      await this.wa.sendText(phone, 'Sorry, something went wrong. Type "menu" to start again. 🙏').catch(() => undefined);
    }
  }

  /** False (after saying why, once) for a disabled account or a phone over its hourly allowance. */
  private async allowed(phone: string, type: InboundMessage['type']): Promise<boolean> {
    const n = await bumpCounter(this.redis, `bot:n:${phone}`, 3600);
    if (n > MAX_MESSAGES_PER_HOUR) {
      if (n === MAX_MESSAGES_PER_HOUR + 1) await this.wa.sendText(phone, 'That is a lot of messages 🙏 Please try again in an hour.');
      return false;
    }
    if (type === 'audio' && (await bumpCounter(this.redis, `bot:voice:${phone}`, 3600)) > MAX_VOICE_PER_HOUR) {
      await this.wa.sendText(phone, 'Too many voice notes in one hour. Please type the details instead 🙏');
      return false;
    }
    const [user] = await this.db.select({ disabledAt: users.disabledAt }).from(users).where(eq(users.phone, phone));
    if (!user?.disabledAt) return true;
    await this.wa.sendText(phone, 'This account has been disabled. Please contact support.');
    return false;
  }

  private async optOut(phone: string) {
    const [u] = await this.db
      .update(users)
      .set({ whatsappUpdates: false, whatsappOffers: false })
      .where(eq(users.phone, phone))
      .returning({ locale: users.locale });
    const hi = u?.locale === 'hi';
    await this.wa.sendText(
      phone,
      hi
        ? 'ठीक है, अब आपको WhatsApp पर Noyta के अपडेट और ऑफ़र नहीं आएँगे। फिर से चालू करने के लिए START लिखें।'
        : "Done. You won't get Noyta updates or offers on WhatsApp any more. Reply START to turn them back on.",
    );
  }

  /** START turns WhatsApp updates back on (offers stay off until chosen in Settings). */
  private async optIn(phone: string) {
    const [u] = await this.db
      .update(users)
      .set({ whatsappUpdates: true })
      .where(and(eq(users.phone, phone), eq(users.whatsappUpdates, false)))
      .returning({ locale: users.locale });
    if (u) {
      await this.wa.sendText(phone, u.locale === 'hi' ? 'WhatsApp पर Noyta के अपडेट फिर से चालू हो गए।' : 'Noyta updates on WhatsApp are on again.');
    }
  }

  private async askType(phone: string) {
    await this.save(phone, { step: 'type' });
    await this.wa.sendList(
      phone,
      '🙏 Namaste! Let us make your invitation card in 2 minutes.\nनमस्ते! 2 मिनट में अपना निमंत्रण कार्ड बनाइए।\n\nWhat is the occasion?',
      'Choose event',
      QUICK_TYPES.map((id) => ({ id: `type:${id}`, title: getEventType(id).label })),
    );
  }

  private async onType(phone: string, replyId?: string) {
    const id = replyId?.replace('type:', '') as EventTypeId | undefined;
    if (!id || !EVENT_TYPES.some((e) => e.id === id)) return this.askType(phone);
    await this.save(phone, { step: 'details', eventType: id });
    await this.wa.sendText(
      phone,
      [
        `Great! ${getEventType(id).emoji} Now send the details in ONE message (type or 🎤 voice note, any language):`,
        '',
        '• Names (e.g. Rahul & Priya)',
        '• Who is inviting (parents / family)',
        '• Date, time and venue for each function',
        '',
        'Example: "Rahul weds Priya, Sharma parivar ki taraf se. Haldi 10 Dec subah 10 baje ghar par, shaadi 11 Dec raat 8 baje Rambagh Palace Jaipur"',
      ].join('\n'),
    );
  }

  private async onDetails(phone: string, state: BotState, text: string) {
    if (text.length < 8) {
      await this.wa.sendText(phone, 'Please send a bit more detail — names, date and venue 🙏');
      return;
    }
    await this.save(phone, { ...state, step: 'language', details: text });
    await this.wa.sendList(
      phone,
      'In which language should the card be written?',
      'Choose language',
      QUICK_LANGS.map((code) => {
        const l = LANGUAGES.find((x) => x.code === code)!;
        return { id: `lang:${code}`, title: `${l.nativeName} (${l.name})` };
      }),
    );
  }

  private async onLanguage(phone: string, state: BotState, replyId?: string) {
    const code = replyId?.replace('lang:', '') as LanguageCode | undefined;
    if (!code || !LANGUAGES.some((l) => l.code === code)) return this.onDetails(phone, state, state.details ?? '');
    // Writing the card takes a while, and a second tap would make (and pay for) a second invitation.
    const making = `bot:making:${phone}`;
    if (!(await this.redis.set(making, '1', 'EX', MAKING_TTL_SEC, 'NX'))) return;
    try {
      // The first tap may have finished between this message's load and now.
      if ((await this.load(phone))?.step === 'language') await this.makeCard(phone, state, code);
    } finally {
      await this.redis.del(making);
    }
  }

  private async makeCard(phone: string, state: BotState, code: LanguageCode) {
    await this.wa.sendText(phone, '✨ Creating your invitation…');

    const { user } = await this.auth.upsertUserByPhone(phone);
    const authUser = { id: user.id, role: user.role };
    const intent = await this.ai.parseIntent(state.details ?? '', user.id);
    const eventType = state.eventType ?? intent.eventType ?? 'other';

    const community = intent.community ?? undefined;
    const content = await this.ai.generateWording(authUser, {
      eventType,
      community,
      language: code,
      tone: 'traditional',
      facts: { primaryNames: intent.primaryNames.slice(0, 2), primaryDetails: [], hosts: intent.hosts ?? undefined, extra: state.details },
    });

    const fns = intent.functions.length
      ? intent.functions
      : [{ name: getEventType(eventType).defaultFunctions[0] ?? 'Event', date: null, time: null, venue: null }];
    // First design for the occasion, preferring one drawn for the family's faith.
    const faith = faithOf(eventType, community);
    const fits = BUILTIN_TEMPLATES.filter((t) => templateSupportsEvent(t, eventType));
    const template = fits.find((t) => !templateFaithClash(t.communities, faith)) ?? fits[0] ?? BUILTIN_TEMPLATES[0]!;

    const event = await this.events.create(authUser, {
      type: eventType,
      language: code,
      community,
      templateId: template.id,
      title: content.headline || getEventType(eventType).label,
      content,
      functions: fns.slice(0, 8).map((f) => ({
        name: f.name,
        startsAt: functionStart(f.date, f.time),
        venueName: f.venue?.trim() || 'Venue to be announced',
      })),
    });
    await this.events.setStatus(authUser, event.id, 'published');
    await this.save(phone, { ...state, step: 'confirm', language: code, eventId: event.id });
    if (!(await this.renderOrUpsell(phone, event.id, () => this.renders.create(authUser, { eventId: event.id, format: 'image' }, { whatsapp: phone })))) return;
    await this.wa.sendText(phone, '🎨 Designing your card. It will arrive here in about a minute.');
  }

  /** Free-plan allowance used up: say so with the upgrade link instead of going quiet. */
  private async renderOrUpsell(phone: string, eventId: string, run: () => Promise<unknown>): Promise<boolean> {
    try {
      await run();
      return true;
    } catch (err) {
      if (!(err instanceof ForbiddenException)) throw err;
      const res = err.getResponse() as { message?: string };
      await this.wa.sendText(phone, `${res.message ?? 'This needs an upgrade.'}
💳 Upgrade here: ${this.env.APP_URL}/dashboard/events/${eventId}?upgrade=1`);
      return false;
    }
  }

  private async onConfirm(phone: string, state: BotState, replyId?: string) {
    if (!state.eventId) return this.askType(phone);
    const editUrl = `${this.env.APP_URL}/dashboard/events/${state.eventId}`;
    if (replyId === 'video') {
      const { user } = await this.auth.upsertUserByPhone(phone);
      const eventId = state.eventId;
      if (!(await this.renderOrUpsell(phone, eventId, () => this.renders.create({ id: user.id, role: user.role }, { eventId, format: 'video' }, { whatsapp: phone })))) return;
      await this.wa.sendText(phone, '🎬 Making your video invite. It takes 2–4 minutes.');
      return;
    }
    if (replyId === 'edit') {
      await this.wa.sendText(phone, `✏️ Edit wording, photos, design and more here (login with this number):\n${editUrl}`);
      return;
    }
    if (replyId === 'hd') {
      await this.wa.sendText(phone, `💳 Remove the watermark and get HD + video + website from ₹79:\n${editUrl}?upgrade=1`);
      return;
    }
    await this.sendPostRenderMenu(phone);
  }

  /** The host's most recent live invitation (by this WhatsApp number), if any. */
  private async hostEvent(phone: string) {
    const [u] = await this.db.select({ id: users.id, role: users.role }).from(users).where(eq(users.phone, phone));
    if (!u) return null;
    const [ev] = await this.db
      .select({ id: events.id, title: events.title })
      .from(events)
      .where(and(eq(events.userId, u.id), ne(events.status, 'archived')))
      .orderBy(desc(events.updatedAt))
      .limit(1);
    return ev ? { user: { id: u.id, role: u.role }, event: ev } : null;
  }

  private async onHost(phone: string, cmd: 'status' | 'remind' | 'host', host: NonNullable<Awaited<ReturnType<BotService['hostEvent']>>>) {
    const dash = `${this.env.APP_URL}/dashboard/events/${host.event.id}`;
    if (cmd === 'host') {
      await this.wa.sendButtons(phone, `🙏 ${host.event.title}\nWhat would you like to do?`, [
        { id: 'host:status', title: '📊 RSVP status' },
        { id: 'host:remind', title: '🔔 Send reminders' },
        { id: 'host:new', title: '➕ New invitation' },
      ]);
      return;
    }
    if (cmd === 'status') {
      const s = await this.guests.rsvpSummary(host.user, host.event.id);
      const lines = [
        `📊 *${host.event.title}*`,
        `Guests: ${s.totals.invited} · sent ${s.totals.sent} · opened ${s.totals.viewed} · replied ${s.totals.responded}`,
        '',
        ...s.functions.map((f) => `• ${f.name}: ✅ ${f.yes}  ❔ ${f.maybe}  ❌ ${f.no}  — ${f.headcount} people`),
      ];
      if (s.totals.checkedIn) lines.push('', `🎟️ Arrived: ${s.totals.checkedIn} families, ${s.totals.checkedInPax} people`);
      lines.push('', `Full list: ${dash}?tab=rsvp`, 'Type *remind* to nudge guests who have not opened it.');
      await this.wa.sendText(phone, lines.join('\n'));
      return;
    }
    // remind: send now through WhatsApp Business when the plan and template allow, else hand over the queue.
    const queueUrl = `${dash}?tab=guests&queue=unopened`;
    if (!this.wa.followUpsReady || !(await this.entitlements.has(host.event.id, 'personalized_links'))) {
      await this.wa.sendText(phone, `🔔 Open your send list and tap through each guest who has not opened the invite yet:\n${queueUrl}`);
      return;
    }
    const { items } = await this.guests.sendQueue(host.user, host.event.id, 'unopened');
    let sent = 0;
    for (const it of items.slice(0, 200)) {
      if (!it.phone) continue;
      try {
        await this.wa.sendFollowUpTemplate(it.phone, it.message);
        await this.guests.markSent([it.guestId], 'unopened');
        sent++;
      } catch (err) {
        this.logger.warn(`bot reminder to ${it.guestId} failed: ${(err as Error).message}`);
      }
    }
    await this.wa.sendText(phone, sent ? `✅ Sent a gentle reminder to ${sent} guests who had not opened the invitation.` : `Everyone with a mobile number has opened it already, or has had a reminder. 🎉\n${dash}?tab=guests`);
  }

  /** Shown after a card arrives. */
  async sendPostRenderMenu(phone: string) {
    await this.wa.sendButtons(phone, 'What next?', [
      { id: 'video', title: '🎬 Make video' },
      { id: 'edit', title: '✏️ Edit card' },
      { id: 'hd', title: '⭐ Get HD' },
    ]);
  }
}
