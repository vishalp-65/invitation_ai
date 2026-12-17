'use client';

import { PRODUCTS } from '@cardai/shared';
import { useQueryClient } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useState, type ComponentType } from 'react';
import { AdminShell } from '@/features/admin/shell';
import { useHydrated, qk } from '@/lib/hooks';

const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const day = (days: number) => iso(days).slice(0, 10);

const PAGES: Record<string, ComponentType> = {
  users: dynamic(() => import('../../admin/users/page')),
  invitations: dynamic(() => import('../../admin/invitations/page')),
  trust: dynamic(() => import('../../admin/trust/page')),
  guests: dynamic(() => import('../../admin/guests/page')),
  growth: dynamic(() => import('../../admin/(insights)/growth/page')),
  acquisition: dynamic(() => import('../../admin/(insights)/acquisition/page')),
  analytics: dynamic(() => import('../../admin/(insights)/analytics/page')),
  orders: dynamic(() => import('../../admin/(money)/orders/page')),
  marketplace: dynamic(() => import('../../admin/marketplace/page')),
  operations: dynamic(() => import('../../admin/operations/page')),
  errors: dynamic(() => import('../../admin/errors/page')),
  activity: dynamic(() => import('../../admin/activity/page')),
  settings: dynamic(() => import('../../admin/settings/page')),
  offers: dynamic(() => import('../../admin/offers/page')),
  filters: dynamic(() => import('../../admin/filters/page')),
  designs: dynamic(() => import('../../admin/designs/page')),
  templates: dynamic(() => import('../../admin/templates/page')),
  emails: dynamic(() => import('../../admin/emails/page')),
};

const NAMES = ['Asha Verma', 'Rohan Iyer', 'Meera Joshi', 'Dev Shah', 'Nisha Rao', 'Karan Mehta'];
const mail = (i: number) => `user${i + 1}@example.test`;
const rows = (keys: string[]) => keys.map((key, i) => ({ key, visitors: 1800 - i * 380, accounts: 140 - i * 28, payers: 22 - i * 4, revenuePaise: 1_420_000 - i * 260_000 }));
const dims = (keys: string[]) => keys.map((key, i) => ({ key, visitors: 1800 - i * 400, signups: 130 - i * 30 }));
const buckets = (labels: string[]) => labels.map((label, i) => ({ key: `b${i}`, label, value: 900 - i * 210 }));
const per = (n: number) => ({ day: n, week: n * 4, month: n * 11, year: n * 60 });
const days = Array.from({ length: 30 }, (_, i) => i - 29);

const message = (subject: string) => ({ type: 'offer', subject, preheader: null, heading: subject, body: 'Hi {{name}}, a sample message.', ctaLabel: 'See designs', ctaUrl: '/templates', couponCode: 'WELCOME20', heroImageUrl: null, hi: null, channel: 'email', whatsappText: null, whatsappSentCount: 0, whatsappFailedCount: 0 });
const audienceSpec = { segment: 'all', locale: 'any', days: null, emails: null };
const RENDERED = { subject: 'Sample email', html: '<div style="font-family:sans-serif;padding:32px"><h1>Sample email</h1><p>Hello there.</p></div>', text: 'Sample email' };

/** Sample answers by API path. Anything not listed fails, which shows that page's error state. */
const DATA: Array<[RegExp, unknown]> = [
  [/^\/admin\/users$/, {
    total: 64, pageSize: 25,
    items: NAMES.map((name, i) => ({ id: `u${i}`, name, email: mail(i), phone: null, role: (['user', 'user', 'designer', 'admin', 'agent', 'user'] as const)[i], avatarUrl: null, createdAt: iso(-i * 9 - 1), lastSeenAt: i === 4 ? null : iso(-i), disabledAt: i === 5 ? iso(-2) : null, google: i % 2 === 0, events: 4 - (i % 4), orders: i % 3, spentPaise: (i % 3) * 119900, activeSeconds30: i === 4 ? 0 : 5400 - i * 700, hasNote: i === 1 })),
  }],
  [/^\/admin\/users\/[^/]+$/, {
    user: { id: 'u0', name: NAMES[0], email: mail(0), phone: null, role: 'user', avatarUrl: null, createdAt: iso(-60), lastSeenAt: iso(-0.1), disabledAt: null, google: true, note: 'Asked about bulk printing', marketingEmails: true, productEmails: true, whatsappOffers: false, whatsappUpdates: true, locale: 'en' },
    events: [{ id: 'e1', title: 'Rahul & Priya’s Wedding', type: 'wedding', templateId: 'raat-mahal-maroon', status: 'published', slug: 'rahul-priya', viewCount: 132, suspendedAt: null, createdAt: iso(-20) }],
    orders: [{ id: 'o1', productCode: 'combo', amountPaise: 119900, status: 'paid', couponCode: null, createdAt: iso(-6), paidAt: iso(-6) }],
    activity: [{ name: 'purchase', path: '/dashboard', templateId: null, device: 'mobile', props: null, createdAt: iso(-6) }, { name: 'event_created', path: '/create', templateId: 'raat-mahal-maroon', device: 'mobile', props: null, createdAt: iso(-20) }],
    spentPaise: 119900,
    time: { today: 600, week: 5400, month: 12600, year: 24000, allTime: 24000, activeDays: 14, activeDays30: 9, pageViews: 188 },
    daily: days.map((d) => ({ day: day(d), seconds: d % 3 ? Math.abs(d * 40) : 0 })),
  }],
  [/^\/admin\/invitations$/, {
    total: 4, pageSize: 25, counts: { all: 4, published: 2, draft: 1, archived: 0, suspended: 1 },
    items: ['Rahul & Priya’s Wedding', 'Aarav turns one', 'Griha Pravesh pooja', 'Free recharge offer'].map((title, i) => ({ id: `e${i}`, title, slug: `sample-${i}`, type: ['wedding', 'birthday', 'griha-pravesh', 'other'][i], status: i === 2 ? 'draft' : 'published', templateId: 'raat-mahal-maroon', viewCount: 214 - i * 50, createdAt: iso(-i * 4 - 1), publishedAt: iso(-i), suspendedAt: i === 3 ? iso(-1) : null, suspendedReason: i === 3 ? 'Spam' : null, siteDesign: null, userId: `u${i}`, userName: NAMES[i], userEmail: mail(i), guests: 86 - i * 20, paidOrders: i === 0 ? 1 : 0 })),
  }],
  [/^\/admin\/trust$/, {
    invitations: [{ id: 'e3', title: 'Free recharge offer', slug: 'sample-3', status: 'published', userId: 'u3', email: mail(3), createdAt: iso(-1), viewCount: 940, signals: ['Suspicious words', 'New account'] }],
    burst: [{ userId: 'u3', email: mail(3), name: NAMES[3], n: 14 }],
    sharedDevices: [{ visitorId: 'v-1a2b', users: ['u1', 'u2'], emails: [mail(1), mail(2)], coupons: ['WELCOME20'] }],
    aliases: [{ inbox: 'sample@example.test', accounts: [{ userId: 'u4', email: 'sample+1@example.test', coupons: ['WELCOME20'] }, { userId: 'u5', email: 'sample+2@example.test', coupons: [] }] }],
    refunders: [{ userId: 'u5', email: mail(5), refunds: 2, refundedPaise: 239800 }],
  }],
  [/^\/admin\/analytics\/guests$/, {
    bucket: 'day', totals: { views: 8412, guestViews: 5120, whatsapp: 4630, mobile: 7410, invitations: 268, published: 151 },
    series: days.map((d) => ({ day: day(d), views: 220 + ((d * 37) % 90) + (d + 30) * 4 })),
    top: ['Rahul & Priya’s Wedding', 'Aarav turns one', 'Haldi ceremony'].map((title, i) => ({ id: `e${i}`, title, type: ['wedding', 'birthday', 'haldi'][i], views: 640 - i * 190, guests: 86 - i * 20, rsvps: 46 - i * 12, yes: 34 - i * 9 })),
    rsvp: { invited: 2140, opened: 1512, rsvps: 890, yes: 702, headcount: 1904 },
    viral: { referred: 41, referredPaying: 6, signups: 312 },
    shares: [{ kind: 'link', count: 412, people: 188 }, { kind: 'file+link', count: 260, people: 121 }],
  }],
  [/^\/admin\/analytics\/growth$/, {
    bucket: 'day', active: { visitors: per(180), users: per(42), stickiness: 21 },
    time: { everyone: per(6), members: per(14), medianDay: 5, totalHoursInRange: 420 },
    timeSeries: days.map((d) => ({ day: day(d), minutes: 300 + (d + 30) * 9, people: 60 + (d + 30), avgMinutes: 5 + ((d + 30) % 4) })),
    timeDistribution: buckets(['Under 1 min', '1–5 min', '5–15 min', 'Over 15 min']),
    repeat: { visitors: 4218, multiDay: 910, returning: 640, avgDays: 1.6, frequency: buckets(['1 day', '2 days', '3–5 days', '6+ days']), payers: 57, repeatPayers: 9, payersInRange: 31, repeatPayersInRange: 5, ordersPerPayer: 1.2, creators: 201, repeatCreators: 44, invitationsPerCreator: 1.4 },
    cohorts: [0, 1, 2, 3].map((c) => ({ cohort: day(-28 + c * 7), size: 90 - c * 8, weeks: Array.from({ length: 4 - c }, (_, week) => ({ week, active: Math.round((90 - c * 8) / (1 + week * 1.8)) })) })),
    conversion: { series: days.map((d) => ({ day: day(d), visitors: 140 + (d + 30) * 2, signups: 8 + ((d + 30) % 7) })), bySource: dims(['google', 'whatsapp', 'direct', 'instagram']), byDevice: dims(['mobile', 'desktop', 'tablet']), byLanding: dims(['/', '/templates', '/pricing']) },
  }],
  [/^\/admin\/analytics\/acquisition$/, {
    totals: { visitors: 4218, located: 3900, india: 3610 }, channels: rows(['organic', 'whatsapp', 'direct', 'social']), campaigns: rows(['diwali-sale', 'wedding-reels']), states: rows(['Maharashtra', 'Gujarat', 'Delhi', 'Karnataka']), tiers: rows(['Metro', 'Tier 2', 'Tier 3']),
    languages: rows(['en', 'hi', 'gu']), networks: rows(['Jio', 'Airtel']), inApp: rows(['WhatsApp', 'Instagram']), devices: rows(['mobile', 'desktop']), countries: rows(['IN', 'US', 'AE']),
  }],
  [/^\/admin\/analytics\/behaviour$/, {
    actions: ['page_view', 'template_view', 'event_created', 'share', 'purchase'].map((name, i) => ({ name, count: 5200 - i * 1200, people: 2100 - i * 480 })),
    pages: ['/', '/templates', '/create', '/pricing'].map((path, i) => ({ path, views: 3200 - i * 700, visitors: 2000 - i * 420 })),
    devices: [{ device: 'mobile', visitors: 3300 }, { device: 'desktop', visitors: 860 }, { device: 'tablet', visitors: 58 }],
    referrers: [{ source: 'google.com', visitors: 1500 }, { source: 'whatsapp', visitors: 1120 }, { source: 'instagram.com', visitors: 410 }],
    heatmap: Array.from({ length: 7 * 24 }, (_, i) => ({ dow: Math.floor(i / 24) + 1, hour: i % 24, count: Math.round(Math.max(0, 60 - Math.abs((i % 24) - 20) * 6)) })),
    sessions: { count: 6120, avgEvents: 7.4, avgMinutes: 5.2 }, dailyActive: days.map((d) => ({ day: day(d), users: 30 + ((d + 40) % 14) })), retention: { cohort: 280, returned: 74 },
  }],
  [/^\/admin\/orders$/, {
    total: 4, pageSize: 25, paidPaise: 299700,
    items: (['paid', 'created', 'failed', 'refunded'] as const).map((status, i) => ({ id: `o${i}a4f9c21`, productCode: ['combo', 'card', 'website', 'combo'][i], amountPaise: [119900, 7900, 59900, 119900][i], listPricePaise: 149900, discountPaise: i ? 0 : 30000, couponCode: i ? null : 'WELCOME20', status, provider: 'razorpay', paymentId: i === 1 ? null : `pay_sample${i}`, createdAt: iso(-i * 2 - 0.2), paidAt: status === 'paid' ? iso(-0.2) : null, userName: NAMES[i], userEmail: mail(i), eventTitle: 'Rahul & Priya’s Wedding', refundedPaise: i === 3 ? 119900 : 0, refundReason: i === 3 ? 'Changed plans' : null, paymentMethod: i === 1 ? null : 'upi' })),
  }],
  [/^\/admin\/templates\/review$/, []],
  [/^\/admin\/designers\/pending$/, [{ userId: 'u2', displayName: 'Studio Meera', portfolioUrl: 'https://example.test' }]],
  [/^\/admin\/print-orders$/, [{ id: 'p1a4f9c21', quantity: 200, paperType: 'matte_300gsm', status: 'requested', shippingAddress: { name: NAMES[0], city: 'Pune', state: 'Maharashtra', pincode: '411001', phone: '+91 00000 00000' } }]],
  [/^\/admin\/operations$/, {
    renders: [{ format: 'image', status: 'completed', count: 812, avgSeconds: 4 }, { format: 'image', status: 'failed', count: 3, avgSeconds: null }, { format: 'video', status: 'completed', count: 214, avgSeconds: 48 }, { format: 'video', status: 'failed', count: 9, avgSeconds: null }, { format: 'video', status: 'queued', count: 2, avgSeconds: null }],
    stuck: 1, failures: [{ id: 'r1', format: 'video', error: 'Timed out after 120000 ms', createdAt: iso(-0.3), eventId: 'e1', title: 'Rahul & Priya’s Wedding', email: mail(0) }],
    ai: [{ kind: 'background', status: 'completed', count: 41, costUsd: 1.62 }, { kind: 'photo_painting', status: 'completed', count: 12, costUsd: 0.74 }, { kind: 'photo_painting', status: 'failed', count: 2, costUsd: 0 }],
    storage: [{ kind: 'photo', files: 1204, bytes: 2.4e9 }, { kind: 'video', files: 214, bytes: 1.1e9 }], invitations: [{ status: 'published', count: 151, suspended: 2 }], tables: [{ name: 'analytics_events', rows: 182000, bytes: 9.6e7 }, { name: 'guests', rows: 21400, bytes: 8.2e6 }],
  }],
  [/^\/admin\/alerts$/, [{ id: 'a1', kind: 'render', severity: 'critical', title: 'A video render is stuck', detail: '1 render waiting over 15 minutes', resolvedAt: null, createdAt: iso(-0.02) }, { id: 'a2', kind: 'payments', severity: 'warn', title: 'Few payments today', detail: null, resolvedAt: iso(-1), createdAt: iso(-1.2) }]],
  [/^\/admin\/errors$/, { last24h: { groups: 2, events: 17 }, items: (['web', 'api', 'worker'] as const).map((source, i) => ({ id: `x${i}`, source, message: ['Cannot read properties of undefined', 'Connection terminated unexpectedly', 'Render timed out'][i], stack: 'Error: sample\n    at sample (file.js:1:1)', url: i ? null : '/dashboard', count: 12 - i * 5, firstSeenAt: iso(-3), lastSeenAt: iso(-0.1 - i), resolvedAt: null })) }],
  [/^\/admin\/audit$/, ['user.sign-out', 'invitation.suspend', 'plan.update', 'order.mark-paid'].map((action, i) => ({ id: `l${i}`, action, target: `t${i}`, targetLabel: [NAMES[1], 'Free recharge offer', 'complete', 'o3a4f9c21'][i], details: i === 2 ? { pricePaise: 119900 } : null, createdAt: iso(-i * 0.6), admin: 'Dev Admin', adminEmail: 'admin@example.test' }))],
  [/^\/admin\/flags$/, ['ai_backgrounds', 'video_renders', 'payments'].map((key, i) => ({ key, enabled: i !== 0, rolloutPct: 100, description: 'Sample switch', message: null, builtin: true, updatedAt: iso(-i) }))],
  [/^\/admin\/admins$/, [{ id: 'dev', name: 'Dev Admin', email: 'admin@example.test', scopes: ['owner'], digest: true, lastSeenAt: iso(0), disabledAt: null }]],
  [/^\/admin\/coupons$/, [{ id: 'c1', code: 'WELCOME20', description: 'First order', kind: 'percent', value: 20, productCodes: [], startsAt: null, endsAt: iso(20), maxUses: 500, perUserLimit: 1, usedCount: 120, active: true, firstOrderOnly: true, minAmountPaise: null, stats: { redemptions: 120, customers: 118, revenuePaise: 8_400_000, discountPaise: 2_100_000, lastUsedAt: iso(-0.4) } }]],
  [/^\/admin\/sales$/, [{ id: 's1', name: 'Wedding season', percentOff: 15, productCodes: [], startsAt: iso(-2), endsAt: iso(8), active: true }]],
  [/^\/admin\/announcements$/, [{ id: 'b1', message: 'New haldi designs are here', ctaLabel: 'See them', ctaUrl: '/templates', tone: 'indigo', audience: 'all', startsAt: null, endsAt: null, active: true }]],
  [/^\/admin\/prices$/, Object.entries(PRODUCTS).map(([code, p], i) => ({ ...p, code, basePricePaise: p.pricePaise, defaults: { name: p.name, description: p.description, pricePaise: p.pricePaise, mrpPaise: null, highlight: false }, override: null, stats: { orders: 24 - i * 2, revenuePaise: 900_000 - i * 70_000, orders30: 8 - Math.min(i, 8) } }))],
  [/^\/admin\/filter-tags$/, { items: ['Haldi', 'Royal', 'Floral'].map((label, i) => ({ id: label.toLowerCase(), label, labelHi: null, facet: i ? 'style' : 'occasion', keywords: ['sample'], targets: ['cards'], sortOrder: i, active: i !== 2, updatedAt: iso(-i) })) }],
  [/^\/admin\/designs$/, ['Raat Mahal', 'Haldi Rasam', 'Gubbare'].map((name, i) => ({ id: ['chat-story', 'insta-stories', 'boarding-pass'][i], name, blurb: 'Sample design', region: 'North', faith: null, isNew: i === 0, night: i === 0, opening: 'doors', music: 'shehnai', hidden: i === 2, hideShowcase: false, featured: i === 0, usage: { events: 40 - i * 12, published: 22 - i * 6, recent: 9 - i * 3, films: 4 - i } }))],
  [/^\/admin\/catalog$/, { eventTypes: [{ type: 'wedding', total: 140, recent: 41, paid: 22 }, { type: 'birthday', total: 61, recent: 18, paid: 5 }], items: ['raat-mahal-maroon', 'gubbare-ice-blue', 'haldi-rasam-mustard'].map((id, i) => ({ id, name: ['Raat Mahal', 'Gubbare', 'Haldi Rasam'][i], family: null, source: 'builtin', premium: i === 0, featured: i === 0, hidden: false, eventTypes: 'all', tags: [], invitations: 90 - i * 24, invitationsInRange: 30 - i * 8, views: 900 - i * 200, selects: 210 - i * 60, orders: 12 - i * 4, revenuePaise: 1_400_000 - i * 400_000, last7: 9 - i * 2, trend: 30 - i * 25, trendScore: 3 - i })) }],
  [/^\/admin\/emails\/overview$/, { reachable: 1720, whatsappReachable: 640, whatsappConfigured: { updates: true, marketing: false }, offersOptedIn: 910, updatesOptedIn: 1600, suppressed: 12, sent30d: 2400, campaigns30d: 3, automationsActive: 2, automationSent30d: 310, openRate30d: 0.415, clickRate30d: 0.062 }],
  [/^\/admin\/emails\/campaigns$/, (['sent', 'scheduled', 'draft'] as const).map((status, i) => ({ id: `m${i}`, ...message(['20% off wedding invitations', 'New haldi designs', 'Winter newsletter'][i]!), audience: 'all', audienceSpec, status, scheduledAt: i === 1 ? iso(1) : null, recipientCount: i ? 0 : 910, sentCount: i ? 0 : 905, failedCount: i ? 0 : 5, deliveredCount: i ? 0 : 890, openedCount: i ? 0 : 402, clickedCount: i ? 0 : 61, bouncedCount: i ? 0 : 4, createdAt: iso(-i - 1), sentAt: i ? null : iso(-1) }))],
  [/^\/admin\/emails\/automations$/, [0, 1].map((i) => ({ id: `w${i}`, name: ['Weekly invitation report', 'Nudge: no invitation yet'][i], ...message(['Your invitation this week', 'Make your first invitation'][i]!), type: ['invitation_report', 'tips'][i], trigger: ['recurring', 'signup'][i], config: i ? { days: 2 } : { cadence: 'weekly', weekday: 1, hour: 10 }, audience: audienceSpec, active: i === 0, sentCount: 310, deliveredCount: 300, openedCount: 140, clickedCount: 32, sent7d: 74, lastRunAt: iso(-0.01), lastSentAt: iso(-1), createdAt: iso(-20), updatedAt: iso(-3) }))],
  [/^\/admin\/emails\/suppressions$/, ['bounced', 'complained', 'manual'].map((reason, i) => ({ email: mail(i), reason, createdAt: iso(-i - 1) }))],
  [/^\/admin\/emails\/templates$/, { provider: 'resend', items: [{ kind: 'otp', label: 'Sign-in code', group: 'Sign-in' }, { kind: 'welcome', label: 'Welcome', group: 'Account' }, { kind: 'receipt', label: 'Payment receipt', group: 'Payments' }] }],
  [/^\/admin\/emails\/templates\/[^/]+\/preview$/, RENDERED],
  [/^\/admin\/emails\/automations\/[^/]+\/recent$/, [{ email: mail(0), name: NAMES[0], period: 'sample', at: iso(-1) }]],
  [/^\/admin\/emails\/automations\/[^/]+\/due$/, { count: 12 }],
  [/^\/admin\/media$/, [{ slot: 'hero_video', label: 'Hero video', accept: ['video/mp4'], maxMb: 30, url: null, custom: false, bytes: null, updatedAt: null }, { slot: 'hero_poster', label: 'Hero poster', accept: ['image/jpeg', 'image/webp'], maxMb: 5, url: null, custom: true, bytes: 240000, updatedAt: iso(-4) }]],
  [/^\/admin\/music$/, ['Shehnai morning', 'Soft piano'].map((title, i) => ({ id: `t${i}`, title, mood: ['traditional', 'calm'][i], durationSec: 94 + i * 30, license: 'Sample licence', active: i === 0, url: '', uses: 42 - i * 30 }))],
  [/^\/admin\/data-requests$/, (['export', 'erasure'] as const).map((kind, i) => ({ id: `q${i}`, user_id: `u${i}`, kind, status: i ? 'completed' : 'pending', note: null, name: NAMES[i], email: mail(i), handledByName: i ? 'Dev Admin' : null, created_at: iso(-i - 1), completed_at: i ? iso(-1) : null }))],
  [/^\/admin\/orders\/[^/]+$/, { order: { id: 'o0a4f9c21', event_id: 'e0', user_id: 'u0', status: 'paid', product_code: 'combo', amount_paise: 119900, provider: 'razorpay', dispute_status: 'open', dispute_reason: 'goods_or_services_not_received', dispute_due_at: iso(6), created_at: iso(-0.2), paid_at: iso(-0.2) }, unlocked: [{ feature: 'image_hd', credits: 0 }, { feature: 'video_hd', credits: 0 }], designerEarning: null }],
  [/^\/admin\/invitations\/[^/]+$/, {
    id: 'e0', title: 'Rahul & Priya’s Wedding', slug: 'sample-0', status: 'published', type: 'wedding', language: 'en', community: null, templateId: 'raat-mahal-maroon', siteDesign: null, shortCode: 'abc12', viewCount: 214, createdAt: iso(-20), updatedAt: iso(-1), publishedAt: iso(-18), suspendedAt: null, suspendedReason: null, passwordProtected: false, userId: 'u0', userName: NAMES[0], userEmail: mail(0),
    functions: [{ id: 'f1', name: 'Haldi', startsAt: iso(11), venueName: 'Home' }, { id: 'f2', name: 'Wedding', startsAt: iso(12), venueName: 'Rambagh Palace' }],
    counts: { guests: 86, guestsOpened: 61, yes: 34, no: 5, maybe: 7, headcount: 92, files: 12, printOrders: 1 },
    orders: [{ id: 'o0a4f9c21', productCode: 'combo', amountPaise: 119900, refundedPaise: 0, status: 'paid', couponCode: 'WELCOME20', paymentMethod: 'upi', createdAt: iso(-6), paidAt: iso(-6) }],
    entitlements: [{ feature: 'image_hd', credits: 0, orderId: 'o0' }, { feature: 'rsvp', credits: 0, orderId: 'o0' }],
    renders: [{ id: 'r1', format: 'image', status: 'completed', progress: 100, watermark: false, error: null, createdAt: iso(-5) }, { id: 'r2', format: 'video', status: 'failed', progress: 40, watermark: false, error: 'Timed out', createdAt: iso(-4) }],
    wishes: [{ id: 'w1', name: NAMES[2], message: 'So happy for you both!', hidden: false, createdAt: iso(-2) }],
    views: days.map((d) => ({ day: day(d), views: 4 + ((d + 33) % 9) })),
  }],
];

/** Look-ups the console sends as POST; every other change is refused. */
const READ_POSTS: Array<[RegExp, unknown]> = [
  [/^\/admin\/emails\/campaigns\/preview$/, RENDERED],
  [/^\/admin\/emails\/audience$/, { count: 910, email: 910, whatsapp: 0, sample: NAMES.slice(0, 3).map((name, i) => ({ email: mail(i), name })), excluded: 810 }],
];

/** Sample answers for `/api/*`, so no request leaves the page. */
function installStub() {
  const w = window as { __adminStub?: boolean };
  if (w.__adminStub) return;
  w.__adminStub = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(url, location.origin).pathname;
    if (!path.startsWith('/api/')) return real(input, init);
    const method = (init?.method ?? 'GET').toUpperCase();
    const hit = (method === 'GET' ? DATA : method === 'POST' ? READ_POSTS : []).find(([re]) => re.test(path.slice(4)));
    const body = hit ? hit[1] : { error: 'Not available in the preview', message: 'Not available in the preview' };
    return new Response(JSON.stringify(body), { status: hit ? 200 : 400, headers: { 'Content-Type': 'application/json' } });
  };
}

export function AdminHarness() {
  const client = useQueryClient();
  const hydrated = useHydrated();
  const name = useSearchParams().get('page') ?? 'users';
  useState(() => {
    client.setQueryDefaults(qk.me, { staleTime: Infinity, retry: false });
    client.setQueryData(qk.me, { id: 'dev', name: 'Dev Admin', email: 'admin@example.test', role: 'admin', adminScopes: ['owner'] });
    return null;
  });
  if (!hydrated) return null;
  installStub();
  const Page = PAGES[name] ?? PAGES.users!;
  return (
    <AdminShell>
      <Page />
    </AdminShell>
  );
}
