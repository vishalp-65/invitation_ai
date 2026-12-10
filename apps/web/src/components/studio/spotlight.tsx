'use client';

import type { CSSProperties, ReactNode } from 'react';

/**
 * A panel with a soft glow that follows the pointer (`.spot` / `.spot-glow` in globals.css).
 * The only interactive bit of the closing CTA, so the rest of that section stays on the server.
 */
export function Spotlight({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      className={className}
      style={style}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }}
    >
      <div aria-hidden className="spot-glow pointer-events-none absolute inset-0" />
      {children}
    </div>
  );
}
