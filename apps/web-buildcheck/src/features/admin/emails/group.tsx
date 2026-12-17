import type { ReactNode } from 'react';

/** One numbered step of a message form. */
export function Group({ n, title, children, aside }: { n: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5 border-b border-ink/10 pb-5 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink-soft">
          {n} — {title}
        </p>
        {aside}
      </div>
      {children}
    </div>
  );
}
