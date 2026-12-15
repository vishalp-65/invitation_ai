import { ForbiddenException, HttpException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { BotService, functionStart } = await import('./bot.service.js');

/** Just enough Redis for the bot: strings, NX and counters (expiry is not exercised). */
function fakeRedis() {
  const m = new Map<string, string>();
  const set = async (k: string, v: string | number, ...o: unknown[]) => {
    if (o.includes('NX') && m.has(k)) return null;
    m.set(k, String(v));
    return 'OK';
  };
  return {
    m,
    get: async (k: string) => m.get(k) ?? null,
    set,
    del: async (k: string) => Number(m.delete(k)),
    multi: () => {
      const ops: Array<() => Promise<unknown>> = [];
      const chain = {
        set: (k: string, v: number, ...o: unknown[]) => (ops.push(() => set(k, v, ...o)), chain),
        incrby: (k: string, by: number) => (ops.push(async () => (m.set(k, String(Number(m.get(k) ?? 0) + by)), Number(m.get(k)))), chain),
        exec: async () => {
          const out: Array<[null, unknown]> = [];
          for (const op of ops) out.push([null, await op()]);
          return out;
        },
      };
      return chain;
    },
  };
}

function setup(user?: { disabledAt: Date | null }) {
  const redis = fakeRedis();
  const sent: string[] = [];
  const wa = { sendText: vi.fn(async (_to: string, t: string) => void sent.push(t)), sendList: vi.fn(async () => undefined), sendButtons: vi.fn(async () => undefined), downloadMedia: vi.fn(async () => ({ buffer: Buffer.alloc(1), mimeType: 'audio/ogg' })) };
  const db = {
    select: () => ({ from: () => ({ where: async () => (user ? [user] : []) }) }),
    update: () => ({ set: () => ({ where: () => ({ returning: async () => [] }) }) }),
  };
  const ai = {
    transcribe: vi.fn(async () => 'Rahul weds Priya on 10 December'),
    parseIntent: vi.fn(async () => ({ eventType: 'wedding', primaryNames: ['Rahul', 'Priya'], hosts: null, functions: [{ name: 'Wedding', date: 'next Friday', time: '8 pm', venue: ' ' }], language: null, community: null })),
    generateWording: vi.fn(async () => ({ headline: 'Wedding', primaryNames: ['Rahul', 'Priya'], primaryDetails: [], familyLines: [] })),
  };
  const events = { create: vi.fn(async (_u: unknown, _i: { functions: Array<{ startsAt: string; venueName: string }> }) => ({ id: 'e1' })), setStatus: vi.fn(async () => undefined) };
  const renders = { create: vi.fn(async () => undefined) };
  const auth = { upsertUserByPhone: vi.fn(async () => ({ user: { id: 'u1', role: 'user' }, isNew: false })) };
  const bot = new BotService({ APP_URL: 'https://x.test' } as never, redis as never, db as never, wa as never, auth as never, ai as never, events as never, renders as never, {} as never, {} as never, {} as never);
  const at = (step: string) => redis.m.set('bot:+9199', JSON.stringify({ step, eventType: 'wedding', details: 'Rahul weds Priya' }));
  const tap = (replyId: string) => bot.handle({ from: '9199', type: 'interactive', text: 'x', replyId });
  return { bot, redis, sent, wa, ai, events, renders, auth, at, tap };
}

describe('WhatsApp bot', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('makes one invitation when the language is tapped twice', async () => {
    s.at('language');
    await Promise.all([s.tap('lang:hi'), s.tap('lang:hi')]);
    await s.tap('lang:hi');
    expect(s.events.create).toHaveBeenCalledTimes(1);
    expect(s.ai.generateWording).toHaveBeenCalledTimes(1);
  });

  it('still makes the card when the AI returns a date or time it cannot use', async () => {
    s.at('language');
    await s.tap('lang:hi');
    const [fn] = s.events.create.mock.calls[0]![1].functions;
    expect(Number.isNaN(Date.parse(fn!.startsAt))).toBe(false);
    expect(fn!.venueName).toBe('Venue to be announced');
  });

  it('says sorry when a step fails, and lets the person try again', async () => {
    s.at('language');
    s.ai.parseIntent.mockRejectedValueOnce(new Error('boom'));
    await s.tap('lang:hi');
    expect(s.sent.at(-1)).toMatch(/something went wrong/);
    await s.tap('lang:hi');
    expect(s.events.create).toHaveBeenCalledTimes(1);
  });

  it('passes on messages written for the person, like a daily limit', async () => {
    s.at('language');
    s.ai.generateWording.mockRejectedValueOnce(new HttpException('Daily limit reached.', 429));
    await s.tap('lang:hi');
    expect(s.sent.at(-1)).toBe('Daily limit reached.');
  });

  it('offers the upgrade when the free allowance is used up', async () => {
    s.at('language');
    s.renders.create.mockRejectedValueOnce(new ForbiddenException('No free images left.'));
    await s.tap('lang:hi');
    expect(s.sent.at(-1)).toMatch(/Upgrade here/);
  });

  it('stops transcribing after ten voice notes in an hour', async () => {
    s.at('details');
    for (let i = 0; i < 12; i++) await s.bot.handle({ from: '9199', type: 'audio', audioId: 'a' });
    expect(s.ai.transcribe).toHaveBeenCalledTimes(10);
  });

  it('goes quiet past sixty messages in an hour, but still hears STOP', async () => {
    for (let i = 0; i < 65; i++) await s.bot.handle({ from: '9199', type: 'text', text: 'hi' });
    expect(s.wa.sendList).toHaveBeenCalledTimes(60);
    expect(s.sent).toHaveLength(1);
    await s.bot.handle({ from: '9199', type: 'text', text: 'STOP' });
    expect(s.sent.at(-1)).toMatch(/won't get Noyta updates/);
  });

  it('does nothing for a disabled account', async () => {
    s = setup({ disabledAt: new Date() });
    s.at('language');
    await s.tap('lang:hi');
    expect(s.events.create).not.toHaveBeenCalled();
    expect(s.sent).toEqual([expect.stringMatching(/disabled/)]);
  });
});

describe('functionStart', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  it('keeps a real date and time, and fills in what cannot be read', () => {
    expect(functionStart('2026-12-10', '20:00', now)).toBe('2026-12-10T20:00:00+05:30');
    expect(functionStart('2026-13-45', '25:00', now)).toBe('2026-12-15T18:00:00+05:30');
    expect(functionStart(null, null, now)).toBe('2026-12-15T18:00:00+05:30');
  });
});
