import type { ReactNode } from 'react';

/** A titled block of controls inside a builder panel. */
export function PanelGroup({
  title,
  children,
  hint,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="text-lg">{title}</h3>
        {hint && <p className="text-sm text-ink-soft">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
