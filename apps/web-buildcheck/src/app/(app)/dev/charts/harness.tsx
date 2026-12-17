'use client';

import type { EventDto, RsvpSummaryDto } from '@cardai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Heatmap } from '@/components/ui/charts';
import { ProgressBar, StatGrid } from '@/components/ui/stats';
import { Card } from '@/features/admin/ui';
import { RsvpPanel } from '@/features/event/rsvp-panel';
import { qk } from '@/lib/hooks';
import AdminRevenuePage from '../../admin/(money)/revenue/page';
import AdminOverviewPage from '../../admin/page';

/** Repeatable wobble, so the sample looks like real traffic and never changes between loads. */
const wave = (i: number, base: number) => Math.max(0, Math.round(base * (1 + 0.45 * Math.sin(i / 2.3) + 0.25 * Math.sin(i * 1.7))));
const day = (i: number) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10);

const OVERVIEW = {
  range: '30d',
  current: { visitors: 4218, signups: 312, activeUsers: 540, eventsCreated: 268, orders: 61, revenuePaise: 3_842_900, payingUsers: 57, discountPaise: 412_000, trackedSignups: 296 },
  previous: { visitors: 3710, signups: 331, activeUsers: 470, eventsCreated: 240, orders: 44, revenuePaise: 2_610_000, payingUsers: 41, discountPaise: 300_000, trackedSignups: 300 },
  totals: { users: 1894, events: 1522, revenuePaise: 11_840_000, orders: 203, payingUsers: 188 },
  series: Array.from({ length: 30 }, (_, i) => ({ day: day(i), visitors: wave(i, 140), signups: wave(i + 3, 10), orders: wave(i, 2), revenuePaise: wave(i, 128_000) })),
  funnel: [
    { key: 'visit', label: 'Visited the site', count: 4218 },
    { key: 'template', label: 'Viewed a template', count: 2105 },
    { key: 'signup', label: 'Signed up', count: 312 },
    { key: 'event', label: 'Created an invitation', count: 268 },
    { key: 'paid', label: 'Paid', count: 57 },
  ],
  products: [
    { code: 'card_single', orders: 24, revenuePaise: 1_190_000 },
    { code: 'wedding_site', orders: 12, revenuePaise: 1_788_000 },
    { code: 'combo', orders: 9, revenuePaise: 864_900 },
  ],
  recentOrders: [],
  topTemplates: [],
};

const REVENUE = {
  totals: { orders: 61, grossPaise: 3_842_900, refundsPaise: 99_800, netPaise: 3_743_100, discountsPaise: 412_000, payers: 57, refundedOrders: 2, activeUsers: 540, signups: 312, arpuPaise: 6931, arppuPaise: 65_668, aovPaise: 62_998 },
  methods: [
    { method: 'upi', orders: 48, amountPaise: 2_900_000 },
    { method: 'card', orders: 10, amountPaise: 800_000 },
    { method: 'netbanking', orders: 3, amountPaise: 142_900 },
  ],
  monthly: Array.from({ length: 12 }, (_, i) => ({ month: new Date(Date.UTC(2026, i, 1)).toISOString().slice(0, 7), product: 'combo', netPaise: 400_000 + i * 310_000 + wave(i, 200_000), orders: 10 + i })),
  ltv: Array.from({ length: 6 }, (_, i) => ({ cohort: `2026-${String(7 + i).padStart(2, '0')}`, size: 90 + i * 22, perUserPaise: Array.from({ length: 6 - i }, (_, m) => 2400 + m * 1300 + i * 200) })),
  coupons: { withOrders: 18, withNetPaise: 900_000, withDiscountPaise: 412_000, withAovPaise: 50_000, withoutOrders: 43, withoutAovPaise: 68_000, avgDiscountPct: 22 },
  byState: [],
  byTier: [],
};

const PLANS = { viewedUpgrade: 420, appliedCoupon: 60, openedCheckout: 210, pressedPay: 118, startedCheckout: 130, paidOrders: 61, items: [], errorReasons: [{ reason: 'Payment was not completed in time', count: 9 }, { reason: 'Bank declined the payment', count: 4 }] };

const SUMMARY: RsvpSummaryDto = {
  functions: [
    { functionId: 'f1', name: 'Haldi', yes: 28, maybe: 4, no: 9, headcount: 74 },
    { functionId: 'f2', name: 'Wedding ceremony', yes: 34, maybe: 7, no: 5, headcount: 97 },
    { functionId: 'f3', name: 'Reception', yes: 0, maybe: 0, no: 0, headcount: 0 },
  ],
  totals: { invited: 86, viewed: 71, responded: 46, sent: 80, checkedIn: 0, checkedInPax: 0 },
  meals: [{ functionId: 'f2', veg: 60, non_veg: 22, jain: 8, vegan: 2, unknown: 5 }],
  needsStay: 12,
};

const ROWS = [
  { id: 'r1', function: 'Wedding ceremony', name: 'Meera Joshi', phone: null, status: 'yes', headcount: 4, mealPreference: 'veg', note: null },
  { id: 'r2', function: 'Wedding ceremony', name: 'Karan Mehta', phone: null, status: 'maybe', headcount: 2, mealPreference: null, note: 'Will confirm by Friday' },
  { id: 'r3', function: 'Haldi', name: 'Nisha Rao', phone: null, status: 'no', headcount: 0, mealPreference: null, note: null },
];

const EVENT = { id: 'dev', language: 'en', features: ['rsvp'], settings: { askMealPreference: true, askAccommodation: true } } as unknown as EventDto;
const CELLS = Array.from({ length: 168 }, (_, i) => ({ dow: Math.floor(i / 24) + 1, hour: i % 24, count: i % 24 < 6 ? 0 : wave(i, 20) }));

export function ChartsHarness() {
  const client = useQueryClient();
  const view = useSearchParams().get('view') ?? 'admin';
  useState(() => {
    const seed = (key: readonly unknown[], data: unknown) => {
      client.setQueryDefaults(key, { staleTime: Infinity, retry: false, refetchInterval: false });
      client.setQueryData(key, data);
    };
    seed(['admin', 'overview', '30d'], OVERVIEW);
    seed(['admin', 'revenue', '30d'], REVENUE);
    seed(['admin', 'plan-stats', '30d'], PLANS);
    seed(qk.rsvpSummary('dev'), SUMMARY);
    seed(['events', 'dev', 'rsvps'], ROWS);
    return null;
  });
  return (
    <main className="admin-main app-ui mx-auto flex w-full max-w-[1280px] min-w-0 flex-col gap-6 px-4 py-8 sm:px-6 lg:px-10">
      {view === 'admin' && (
        <>
          <AdminOverviewPage />
          <Card title="When people visit" description="Indian time">
            <Heatmap cells={CELLS} />
          </Card>
        </>
      )}
      {view === 'revenue' && <AdminRevenuePage />}
      {view === 'replies' && <RsvpPanel event={EVENT} onUpgrade={() => undefined} />}
      {view === 'checkin' && (
        <div>
          <StatGrid items={[{ label: 'Families arrived', value: '38 / 86' }, { label: 'People inside', value: 1104 }, { label: 'People expected', value: 2970, note: '62%' }]} />
          <ProgressBar className="mt-3" value={38} max={86} label="Families arrived" />
        </div>
      )}
    </main>
  );
}
