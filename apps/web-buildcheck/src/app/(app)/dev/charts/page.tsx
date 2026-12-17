import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ChartsHarness } from './harness';

/** Internal QA page: every chart and stat block with sample data (no backend needed). `?view=admin|revenue|replies|checkin`. Not available in production. */
export default function DevCharts() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Suspense>
      <ChartsHarness />
    </Suspense>
  );
}
