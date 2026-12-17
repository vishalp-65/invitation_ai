import type { ReactNode } from 'react';
import { SectionTabs } from '@/features/admin/section-tabs';

const TABS = [
  { href: '/admin/revenue', label: 'Revenue' },
  { href: '/admin/orders', label: 'Orders' },
];

/** Revenue numbers and the orders behind them: one sidebar entry, two tabs. */
export default function MoneyLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SectionTabs label="Revenue and orders" tabs={TABS} />
      {children}
    </>
  );
}
