import type { ReactNode } from 'react';
import { SectionTabs } from '@/features/admin/section-tabs';

const TABS = [
  { href: '/admin/growth', label: 'Growth & retention' },
  { href: '/admin/acquisition', label: 'Acquisition & India' },
  { href: '/admin/analytics', label: 'Behaviour' },
];

/** Growth, acquisition and behaviour: one sidebar entry, three tabs. */
export default function InsightsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SectionTabs label="Audience" tabs={TABS} />
      {children}
    </>
  );
}
