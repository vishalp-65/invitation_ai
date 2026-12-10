import { fillVariables, legacyAudienceSpec } from '@cardai/shared';
import { describe, expect, it } from 'vitest';
import { renderMail, TEMPLATES } from './index.js';

const ctx = { appUrl: 'https://noyta.in', locale: 'en' as const, unsubscribeUrl: 'https://noyta.in/email/unsubscribe?u=x&t=y' };
const base = { ...TEMPLATES.campaign.sample, couponCode: null, ctaLabel: null, ctaUrl: null };

describe('admin notifications', () => {
  it('renders the light markdown body', () => {
    const r = renderMail(
      'campaign',
      {
        ...base,
        body: [
          '## What changed',
          'Read the **full notes** on [our blog](/blog/update).',
          '1. Open the editor\n2. Pick a design',
          '> **Heads up**\n> Old links keep working.',
          '---',
          '![New editor](https://cdn.noyta.in/x.png)',
          '[[See what is new|/whats-new]]',
        ].join('\n\n'),
      },
      ctx,
    );
    expect(r.html).toContain('<h2');
    expect(r.html).toContain('<strong>full notes</strong>');
    expect(r.html).toContain('href="https://noyta.in/blog/update"');
    expect(r.html).toMatch(/>1\.<\/td>/);
    expect(r.html).toContain('Heads up');
    expect(r.html).toContain('src="https://cdn.noyta.in/x.png"');
    expect(r.html).toContain('href="https://noyta.in/whats-new"');
    expect(r.text).toContain('our blog (https://noyta.in/blog/update)');
  });

  it('never lets admin markdown inject HTML or script links', () => {
    const r = renderMail('campaign', { ...base, body: '**<img src=x onerror=alert(1)>** [x](javascript:alert(1))\n\n[[Go|javascript:alert(1)]]' }, ctx);
    expect(r.html).not.toContain('<img src=x');
    expect(r.html).not.toContain('javascript:');
  });

  it('picks the footer and unsubscribe link by consent', () => {
    const offer = renderMail('campaign', { ...base, type: 'offer' }, ctx);
    expect(offer.html).toContain('from offer emails');
    const update = renderMail('campaign', { ...base, type: 'update' }, ctx);
    expect(update.html).toContain('from product updates');
    const incident = renderMail('campaign', { ...base, type: 'incident' }, ctx);
    expect(incident.html).not.toContain('email/unsubscribe');
    expect(incident.html).toContain('service notice');
  });

  it('shows a host their invitation numbers', () => {
    const r = renderMail('report.invitations', TEMPLATES['report.invitations'].sample, ctx);
    expect(r.html).toContain('Priya weds Arjun');
    expect(r.html).toContain('184');
    expect(r.html).toContain('86 of 120 guests opened');
    expect(r.html).toContain('/dashboard/events/');
    const hi = renderMail('report.invitations', TEMPLATES['report.invitations'].sample, { ...ctx, locale: 'hi' });
    expect(hi.html).toContain('आ रहे हैं');
  });

  it('fills variables with fallbacks', () => {
    expect(fillVariables('Hi {{firstName|there}}, {{ invitationCount }} invites', { firstName: null, invitationCount: 2 })).toBe('Hi there, 2 invites');
    expect(fillVariables('{{unknown}}!', {})).toBe('!');
  });

  it('maps old campaign audiences', () => {
    expect(legacyAudienceSpec('inactive_30d')).toEqual({ segment: 'inactive', days: 30 });
    expect(legacyAudienceSpec('never_paid')).toEqual({ segment: 'free' });
    expect(legacyAudienceSpec('paid')).toEqual({ segment: 'paid' });
  });
});
