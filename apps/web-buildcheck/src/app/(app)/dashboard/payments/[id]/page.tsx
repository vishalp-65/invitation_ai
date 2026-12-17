import type { Metadata } from 'next';
import { PaymentPage } from '@/features/checkout/payment-page';

export const metadata: Metadata = { title: 'Payment' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PaymentPage id={(await params).id} />;
}
