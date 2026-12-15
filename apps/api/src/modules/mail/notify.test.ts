import { describe, expect, it, vi } from 'vitest';

// The real services import the DB / Redis module; NotifyService only needs them for sending.
vi.mock('./audience.service.js', () => ({ AudienceService: class {} }));
vi.mock('./mail.service.js', () => ({ MailService: class {} }));
vi.mock('../../infra/infra.module.js', () => ({ REDIS: 'REDIS' }));
vi.mock('../whatsapp/whatsapp.client.js', () => ({ WhatsAppClient: class {} }));
import type { Env } from '../../config/env.js';
import { istNow, weekKey } from './automation-time.js';
import { flattenForTemplate, markdownToWhatsApp } from './whatsapp-text.js';
import type { AudienceMember } from './audience.service.js';
import type { MailService } from './mail.service.js';
import { NotifyService, type NotificationMessage } from './notify.service.js';

const notify = new NotifyService({ APP_URL: 'https://noyta.in' } as Env, {} as never, {} as MailService, {} as never, { configured: false } as never);
const member: AudienceMember = { id: 'u1', email: 'priya@example.com', phone: '+919876543210', viaEmail: true, viaWhatsApp: true, name: 'Priya Sharma', locale: 'en', paid: false, invitationCount: 1, latestInvitation: 'Priya weds Arjun' };
const msg: NotificationMessage = {
  type: 'update',
  subject: 'Hi {{firstName}}',
  preheader: null,
  heading: 'News',
  body: 'English body for {{latestInvitation}}',
  ctaLabel: 'Open',
  ctaUrl: '{{eventLink}}',
  couponCode: null,
  heroImageUrl: null,
  hi: { subject: 'नमस्ते {{firstName}}', preheader: null, heading: 'समाचार', body: '{{latestInvitation}} के लिए हिंदी संदेश', ctaLabel: 'खोलें' },
};

describe('notification personalisation', () => {
  it('fills variables in the English version', () => {
    const p = notify.props(msg, member);
    expect(p.subject).toBe('Hi Priya');
    expect(p.body).toContain('Priya weds Arjun');
    expect(p.ctaUrl).toBe('https://noyta.in/dashboard');
  });

  it('uses the Hindi version for Hindi readers, keeping shared links', () => {
    const p = notify.props(msg, { ...member, locale: 'hi' });
    expect(p.subject).toBe('नमस्ते Priya');
    expect(p.ctaLabel).toBe('खोलें');
    expect(p.ctaUrl).toBe('https://noyta.in/dashboard');
  });

  it('falls back to English when there is no Hindi version', () => {
    expect(notify.props({ ...msg, hi: null }, { ...member, locale: 'hi' }).subject).toBe('Hi Priya');
  });
});

describe('event date in mails', () => {
  // 6:30 pm on the 20th in New York, already the 21st in India.
  const eventAt = new Date('2026-12-20T23:30:00Z');
  it('is the day where the event is', () => {
    expect(notify.vars(member, { eventId: 'e1', eventTitle: 'T', eventAt, timezone: 'America/New_York' }).eventDate).toBe('20 Dec 2026');
    expect(notify.vars(member, { eventId: 'e1', eventTitle: 'T', eventAt, timezone: 'Asia/Kolkata' }).eventDate).toBe('21 Dec 2026');
  });
});

describe('automation time', () => {
  it('gives every day of a week the same key (Monday)', () => {
    expect(weekKey('2026-12-07')).toBe('2026-12-07');
    expect(weekKey('2026-12-10')).toBe('2026-12-07');
    expect(weekKey('2026-12-13')).toBe('2026-12-07');
    expect(weekKey('2026-12-14')).toBe('2026-12-14');
  });

  it('reads the IST clock', () => {
    // 20:00 UTC = 01:30 IST next day.
    expect(istNow(new Date('2026-12-10T20:00:00Z'))).toMatchObject({ date: '2026-12-11', hour: 1 });
  });
});

describe('WhatsApp text', () => {
  it('turns the email markdown into one WhatsApp line', () => {
    const out = markdownToWhatsApp('## Big news\n\nWe made **videos** faster.\n\n- One\n- Two\n\n[[See it|/designs]]\n![x](https://a.b/c.png)', 'https://noyta.in');
    expect(out).toBe('*Big news* We made *videos* faster. • One • Two See it: https://noyta.in/designs');
    expect(out).not.toMatch(/\n/);
  });

  it('stays within the template limit, cutting at a word', () => {
    const out = flattenForTemplate('word '.repeat(400), 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith('…')).toBe(true);
  });

  it('builds a personalised one-line message, in Hindi for Hindi readers', () => {
    const text = notify.whatsappText(msg, member);
    expect(text).toBe('*News* English body for Priya weds Arjun Open: https://noyta.in/dashboard');
    expect(notify.whatsappText({ ...msg, type: 'incident', whatsappText: 'We are fixing {{firstName}}' }, member)).toBe('We are fixing Priya');
    expect(notify.whatsappText(msg, { ...member, locale: 'hi' })).toContain('*समाचार*');
  });
});
