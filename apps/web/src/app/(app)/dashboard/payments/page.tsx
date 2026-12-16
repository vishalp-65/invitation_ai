import type { Metadata } from 'next';
import { PaymentsList } from '@/features/checkout/payments-list';

export const metadata: Metadata = { title: 'Payments' };

export default function Page() {
  return <PaymentsList />;
}
