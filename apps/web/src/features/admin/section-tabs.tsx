'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Related admin pages shown as one section with tabs (e.g. Growth · Acquisition · Behaviour), so the
 * sidebar stays short. Each tab keeps its own URL.
 */
export function SectionTabs({ label, tabs }: { label: string; tabs: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="mb-6 flex overflow-x-auto border-b border-ink/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((t) => {
        const on = pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className="-mb-px whitespace-nowrap border-b-2 border-transparent px-4 py-2.5 text-sm text-ink-soft transition-colors hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink"
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
