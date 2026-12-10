'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { qk } from '@/lib/hooks';
import DashboardPage from '../../dashboard/page';

const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/** Sample invitations covering every state the dashboard shows. */
const SAMPLE = [
  { id: 'e1', slug: 'rahul-priya', title: 'Rahul & Priya’s Wedding', type: 'wedding', status: 'published', templateId: 'raat-mahal-maroon', language: 'en', viewCount: 0, updatedAt: iso(-1), firstStartsAt: iso(12), guestCount: 86, comingCount: 0, shared: false, paid: false },
  { id: 'e2', slug: 'aarav-1', title: 'Aarav turns one', type: 'birthday', status: 'published', templateId: 'gubbare-ice-blue', language: 'en', viewCount: 214, updatedAt: iso(-3), firstStartsAt: iso(40), guestCount: 60, comingCount: 41, shared: false, paid: true },
  { id: 'e3', slug: 'griha-1', title: 'गृह प्रवेश पूजा', type: 'griha-pravesh', status: 'draft', templateId: 'kamal-deep-champagne', language: 'hi', viewCount: 0, updatedAt: iso(-0.2), firstStartsAt: null, guestCount: 0, comingCount: 0, shared: false, paid: false },
  { id: 'e4', slug: 'haldi-1', title: 'Haldi ceremony', type: 'haldi', status: 'published', templateId: 'haldi-rasam-mustard', language: 'en', viewCount: 58, updatedAt: iso(-20), firstStartsAt: iso(-10), guestCount: 30, comingCount: 24, shared: true, paid: false },
];

/**
 * Internal QA page: the dashboard against stubbed data (no backend or sign-in needed).
 * `?empty` shows the first-run state, `?draft` only a draft (the "pick up where you left off" panel).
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
    return null;
  });
  return (
    <AppShell>
      <DashboardPage />
    </AppShell>
  );
}
