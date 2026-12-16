import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CheckoutPage } from '@/features/checkout/checkout-page';

export const metadata: Metadata = { title: 'Checkout' };

export default async function Page({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  if (!(await searchParams).event) redirect('/dashboard');
  return <CheckoutPage />;
}
