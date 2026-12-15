import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { DashboardHarness } from './harness';

/** Internal QA page: the dashboard with sample invitations (no backend needed). `?empty` / `?draft` pick a state; `?event` shows one invitation. Not available in production. */
export default function DevDashboard() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Suspense>
      <DashboardHarness />
    </Suspense>
  );
}
