'use client';

import { clsx } from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

/**
 * One footer heading with its links. From tablet up the links are always shown; on phones they
 * fold under the heading, so the footer is a short list instead of four screens of links. The
 * links stay in the HTML either way, so search engines still find every page.
 */
export function FooterGroup({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={clsx('max-sm:border-b max-sm:border-white/10', className)}>
      <h3 className="text-sm font-medium text-white">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 w-full items-center justify-between text-left sm:hidden"
        >
          {title}
          <ChevronDown className={clsx('size-4 text-white/60 transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        <span className="max-sm:hidden">{title}</span>
      </h3>
      <div id={id} className={clsx('max-sm:pb-4 sm:mt-6', !open && 'max-sm:hidden')}>
        {children}
      </div>
    </div>
  );
}
