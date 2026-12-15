import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminHarness } from './harness';

/** Internal QA page: the admin console with sample data (no backend or sign-in needed). `?page=users`, `?page=operations`, … Not available in production. */
export default function DevAdmin() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Suspense>
      <AdminHarness />
    </Suspense>
  );
}
