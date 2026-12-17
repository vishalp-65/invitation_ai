import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/** Shared section frame: wide container with the template's gutters. Server-safe. */
export function Frame({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('relative mx-auto max-w-[1400px] px-5 sm:px-6 lg:px-12', className)}>{children}</div>;
}

/** Mono label with a rule before it ("—— Process"). Server-safe. */
export function Kicker({ children, center, className }: { children: ReactNode; center?: boolean; className?: string }) {
  return <span className={clsx('kicker', center && 'kicker-center', className)}>{children}</span>;
}
