'use client';

import { eventSettingsSchema, INSIGHT_DAYS, PRODUCTS, type EventInsightsDto, type InsightDays, type PaymentDto } from '@cardai/shared';
import { sampleSiteData } from '@/features/site/sample-site';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { qk } from '@/lib/hooks';
import EventPage from '../../dashboard/events/[id]/page';
import CheckInPage from '../../dashboard/events/[id]/checkin/page';
import DesignerPage from '../../designer/page';
import GuestsPage from '../../dashboard/guests/page';
import OrdersPage from '../../dashboard/orders/page';
import DashboardPage from '../../dashboard/page';
import { CheckoutPage } from '@/features/checkout/checkout-page';
import { PaymentPage } from '@/features/checkout/payment-page';
import { PaymentsList } from '@/features/checkout/payments-list';
import SettingsPage from '../../dashboard/settings/page';

const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/** Sample invitations covering every state the dashboard shows. */
const SAMPLE = [
  { id: 'e1', slug: 'rahul-priya', title: 'Rahul & Priya’s Wedding', type: 'wedding', status: 'published', templateId: 'raat-mahal-maroon', language: 'en', viewCount: 132, updatedAt: iso(-1), firstStartsAt: iso(12), guestCount: 86, openedCount: 61, comingCount: 97, replies: { yes: 34, maybe: 7, no: 5, waiting: 40 }, shared: false, paid: false },
  { id: 'e2', slug: 'aarav-1', title: 'Aarav turns one', type: 'birthday', status: 'published', templateId: 'gubbare-ice-blue', language: 'en', viewCount: 214, updatedAt: iso(-3), firstStartsAt: iso(40), guestCount: 60, openedCount: 48, comingCount: 41, replies: { yes: 18, maybe: 0, no: 2, waiting: 40 }, shared: false, paid: true },
  { id: 'e3', slug: 'griha-1', title: 'गृह प्रवेश पूजा', type: 'griha-pravesh', status: 'draft', templateId: 'kamal-deep-champagne', language: 'hi', viewCount: 0, updatedAt: iso(-0.2), firstStartsAt: null, guestCount: 0, comingCount: 0, replies: { yes: 0, maybe: 0, no: 0, waiting: 0 }, shared: false, paid: false },
  { id: 'e4', slug: 'haldi-1', title: 'Haldi ceremony', type: 'haldi', status: 'published', templateId: 'haldi-rasam-mustard', language: 'en', viewCount: 58, updatedAt: iso(-20), firstStartsAt: iso(-10), guestCount: 30, openedCount: 22, comingCount: 24, replies: { yes: 12, maybe: 1, no: 3, waiting: 14 }, shared: true, paid: false },
];

/** One published invitation for `?event` (add `&tab=guests|edit|upgrade|family|gifts`, or `&print&tab=print`, for the other tabs). */
const EVENT = {
  id: 'dev', slug: 'rahul-priya', status: 'published', type: 'wedding', language: 'en', secondaryLanguage: null, community: 'hindu-north',
  templateId: 'raat-mahal-maroon', title: 'Rahul & Priya’s Wedding', design: null, designVersion: 1,
  content: { headline: 'Wedding Celebration', primaryNames: ['Rahul', 'Priya'], primaryDetails: [], connector: 'weds', message: '', familyLines: [] },
  settings: eventSettingsSchema.parse({}),
  functions: [{ id: 'f1', sortOrder: 0, name: 'Wedding ceremony', startsAt: iso(12), venueName: 'Rambagh Palace, Jaipur', venueAddress: 'Jaipur' }],
  features: ['rsvp', 'guests', 'image_hd'], credits: {}, viewCount: 132, access: 'owner', createdAt: iso(-20), updatedAt: iso(-1),
};
const GUESTS = [['Meera Joshi', 'yes', 4], ['Karan Mehta', 'maybe', 2], ['Nisha Rao', 'no', 0], ['Dev Shah', null, 0]].map(([name, status, headcount], i) => ({
  id: `g${i}`, name, phone: null, email: null, groupLabel: i % 2 ? 'Friends' : 'Family', salutation: null, maxPax: 4, functionIds: null, token: `t${i}`,
  inviteUrl: 'https://example.test/x', shortUrl: 'https://example.test/x', stay: null, invitedAt: iso(-3), viewCount: i, firstViewedAt: null, lastViewedAt: i ? iso(-1) : null,
  nudges: [], checkedInAt: null, checkedInPax: null, thankedAt: null, rsvp: status ? { f1: { status, headcount } } : {},
}));

/** `&photos`: four uploaded photos on the invitation, for the Design tab. */
const PHOTOS = ['alpana-ivory', 'alpana-temple', 'alpona-cream', 'alpona-ivory'].map((f, i) => ({ id: `p${i}`, kind: 'photo', url: `/showcase/${f}.jpg`, contentType: 'image/jpeg', width: 800, height: 1200, createdAt: iso(-i) }));
/** Numbers for `?event` (`&quiet`: an invitation nobody has opened yet). */
const sampleInsights = (days: InsightDays): EventInsightsDto => {
  const series = Array.from({ length: days }, (_, i) => {
    const ago = days - 1 - i;
    const opens = ago > 24 ? 0 : [3, 8, 14, 9, 5, 2, 11][ago % 7]! + (ago < 4 ? 6 : 0);
    return { day: iso(-ago).slice(0, 10), opens, people: Math.floor(opens * 0.6) };
  });
  const sum = (k: 'opens' | 'people') => series.reduce((n, d) => n + d[k], 0);
  return {
    days,
    series,
    allTime: { opens: 347, people: 148 },
    period: { opens: sum('opens'), people: sum('people'), personalOpens: Math.round(sum('opens') * 0.4), phoneOpens: Math.round(sum('opens') * 0.88) },
    previous: days === 7 ? { opens: 61, people: 44 } : null,
    guests: { invited: 86, sent: 80, opened: 61, replied: 46 },
    replies: { yes: 34, maybe: 7, no: 5, headcount: 97 },
    wishes: 12,
    recent: GUESTS.map((g, i) => ({ id: g.id, name: String(g.name), at: iso(-i * 0.4 - 0.01), opens: i + 1, reply: (['yes', 'maybe', 'no', null] as const)[i]! })),
  };
};
const quietInsights = (days: InsightDays): EventInsightsDto => ({
  days,
  series: sampleInsights(days).series.map((d) => ({ ...d, opens: 0, people: 0 })),
  allTime: { opens: 0, people: 0 },
  period: { opens: 0, people: 0, personalOpens: 0, phoneOpens: 0 },
  previous: null,
  guests: { invited: 0, sent: 0, opened: 0, replied: 0 },
  replies: { yes: 0, maybe: 0, no: 0, headcount: 0 },
  wishes: 0,
  recent: [],
});

const RSVP_SUMMARY = {
  functions: [{ functionId: 'f1', name: 'Wedding ceremony', yes: 34, maybe: 7, no: 5, headcount: 97 }],
  totals: { invited: 86, viewed: 61, responded: 46, sent: 80, checkedIn: 0, checkedInPax: 0 },
  meals: [{ functionId: 'f1', veg: 60, non_veg: 20, jain: 9, vegan: 2, unknown: 6 }],
  needsStay: 4,
};
const RSVPS = GUESTS.slice(0, 3).map((g, i) => ({ id: `r${i}`, function: 'Wedding ceremony', name: g.name, phone: null, status: (['yes', 'maybe', 'no'] as const)[i], headcount: [4, 2, 0][i], mealPreference: i ? null : 'veg', note: i ? null : 'Arriving the night before' }));
const ORDERS = (['printing', 'quoted', 'delivered', 'cancelled'] as const).map((status, i) => ({
  id: `${i}a4f9c21-dev`, eventId: 'dev', quantity: [200, 100, 350, 50][i], paperType: 'Matte 300 gsm', status, quotePaise: i === 3 ? null : 650000 * (i + 1), createdAt: iso(-4 - i * 9),
}));
const SESSIONS = [
  { id: 's1', userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36', createdAt: iso(-12), expiresAt: iso(48), current: true },
  { id: 's2', userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36', createdAt: iso(-30), expiresAt: iso(30), current: false },
];
const GIFTS = {
  totalAmount: 7200, thanked: 1,
  items: [['Meera Joshi', 5100, 'upi'], ['Karan Mehta', 2100, 'cash'], ['Nisha Rao', null, 'gift']].map(([name, amount, method], i) => ({ id: `s${i}`, guestId: null, name, phone: null, amount, method, note: i === 2 ? 'Silver bowl set' : null, source: i ? 'host' : 'guest', thankedAt: i ? null : iso(-1), wishId: null, createdAt: iso(-i) })),
};
const MEMBERS = { items: [['Rohan Verma', 'editor', true], [null, 'guests', false]].map(([name, role, accepted], i) => ({ id: `m${i}`, email: `family${i}@example.test`, name, role, accepted, createdAt: iso(-i) })) };
const PAYMENTS: PaymentDto[] = (
  [
    ['paid', 'combo', 'Complete', 119900, 0],
    ['failed', 'video', 'Video Invite', 24900, 0],
    ['open', 'website', 'Site Premium', 59900, 0],
    ['partly_refunded', 'card', 'Image Card', 7900, 3900],
    ['refunded', 'print', 'Print-ready PDF', 9900, 9900],
  ] as const
).map(([state, productCode, productName, list, refundedPaise], i) => {
  const off = i === 0 ? 24000 : 0;
  const paid = state !== 'failed' && state !== 'open';
  return {
    id: `${state}-9b2f6c1e`, eventId: 'dev', eventTitle: EVENT.title, eventExists: i !== 4, productCode, productName, features: [...PRODUCTS[productCode].features], credits: PRODUCTS[productCode].credits ?? {}, state,
    listPricePaise: list, discountPaise: off, couponCode: off ? 'SHAADI20' : null, amountPaise: list - off, refundedPaise, refundedAt: refundedPaise ? iso(-1) : null, refundStatus: refundedPaise ? 'processed' : null,
    method: paid ? 'upi' : null, paymentId: paid ? 'pay_PQ8x2LmN0aBc' : null, failureReason: state === 'failed' ? 'Your payment was declined by the bank.' : null, createdAt: iso(-i * 3), paidAt: paid ? iso(-i * 3) : null,
  };
});
/** `?page=payment&state=paid|failed|open|partly_refunded|refunded` (`&new=1`: just back from paying). */
const PaymentSample = () => <PaymentPage id={`${useSearchParams().get('state') ?? 'paid'}-9b2f6c1e`} />;

const PAGES: Record<string, () => React.ReactNode> = { checkout: CheckoutPage, payment: PaymentSample, payments: PaymentsList, checkin: CheckInPage, designer: DesignerPage, guests: GuestsPage, orders: OrdersPage, settings: SettingsPage };

/**
 * Internal QA page: the dashboard against stubbed data (no backend or sign-in needed).
 * `?page=checkout&event=dev&plan=combo` is the checkout, `?page=payments` and `?page=payment` what comes after it.
 * `?page=guests|orders|settings|checkin|designer` (`&fail`: the last two when loading fails) shows those pages instead. `?empty` shows the first-run state, `?draft` only a draft (the "pick up where you left off" panel).
 */
export function DashboardHarness() {
  const client = useQueryClient();
  const params = useSearchParams();
  // Seed once, before the first render of the page, and stop the real requests from replacing it.
  useState(() => {
    const items = params.has('empty') ? [] : params.has('draft') ? SAMPLE.filter((e) => e.status === 'draft') : SAMPLE;
    client.setQueryDefaults(qk.events, { staleTime: Infinity, retry: false });
    client.setQueryDefaults(qk.me, { staleTime: Infinity, retry: false });
    client.setQueryData(qk.events, { items });
    client.setQueryData(qk.me, { id: 'dev', name: 'Asha Verma', email: 'dev@example.test' });
    const seed = (key: readonly unknown[], data: unknown) => {
      client.setQueryDefaults(key, { staleTime: Infinity, retry: false });
      client.setQueryData(key, data);
    };
    // Each tile draws its own invitation: names that differ from the design's sample picture.
    const names: Record<string, string[]> = { e1: ['Rahul', 'Priya'], e2: ['Aarav'], e3: ['शर्मा परिवार'], e4: ['Nisha'] };
    for (const e of SAMPLE) {
      const content = { ...EVENT.content, headline: e.title, primaryNames: names[e.id]! };
      const site = sampleSiteData(0);
      seed(qk.event(e.id), { ...EVENT, ...e, content, features: e.paid ? ['image_hd', 'video_hd'] : [] });
      seed([...qk.site(e.id), 'preview'], { ...site, event: { ...site.event, title: e.title, content: { ...site.event.content, primaryNames: names[e.id]! } } });
    }
    // The page reads its id from the address, which has none here.
    const photos = params.has('photos') ? PHOTOS : [];
    const shown = { ...EVENT, settings: { ...EVENT.settings, photoAssetIds: photos.map((p) => p.id) } };
    seed(qk.event('dev'), shown);
    seed(['events', undefined], params.has('print') ? { ...shown, features: [...EVENT.features, 'print_pdf'] } : shown);
    seed(qk.media('dev'), { items: photos });
    seed(['events', 'dev', 'gifts'], GIFTS);
    seed(['events', 'dev', 'members'], MEMBERS);
    seed(['print-partners'], { items: [{ id: 'p1', name: 'Sample Press', city: 'Jaipur', state: 'Rajasthan' }] });
    // `?many`: a big wedding, to check that a long list stays quick.
    seed(qk.guests('dev'), { items: params.has('many') ? Array.from({ length: 600 }, (_, i) => ({ ...GUESTS[i % 4]!, id: `g${i}`, name: `${GUESTS[i % 4]!.name} ${i + 1}`, phone: `+9198${String(10000000 + i)}` })) : GUESTS });
    if (!params.has('fail')) seed(qk.guests(undefined as never), { items: GUESTS });
    if (!params.has('fail')) {
      seed(['designer', 'me'], params.has('empty') ? null : { status: 'approved', displayName: 'Asha Verma', revenueSharePct: 40 });
      seed(['designer', 'templates'], (['draft', 'submitted', 'approved', 'rejected'] as const).map((status, i) => ({ id: `d${i}`, templateKey: `t${i}`, name: `Theme ${i + 1}`, status, salesCount: i * 3, reviewNote: status === 'rejected' ? 'Text is hard to read on the background.' : null })));
      seed(['designer', 'earnings'], { pendingPaise: 125000, paidPaise: 480000 });
    }
    seed(qk.rsvpSummary('dev'), RSVP_SUMMARY);
    if (!params.has('fail')) for (const d of INSIGHT_DAYS) seed(qk.insights('dev', d), params.has('quiet') ? quietInsights(d) : sampleInsights(d));
    seed(['events', 'dev', 'rsvps'], RSVPS);
    seed(['print-orders'], params.has('empty') ? [] : ORDERS);
    seed(['payments'], { items: params.has('empty') ? [] : PAYMENTS });
    for (const p of PAYMENTS) seed(['payments', p.id], p);
    seed(['auth', 'sessions'], SESSIONS);
    seed(qk.renders('dev'), { items: [] });
    return null;
  });
  const Page = PAGES[params.get('page') ?? ''] ?? (params.has('event') ? EventPage : DashboardPage);
  return (
    <AppShell>
      <Page />
    </AppShell>
  );
}
