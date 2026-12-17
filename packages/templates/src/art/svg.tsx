import type { ReactNode } from 'react';

/** The box every ornament is drawn in: `w` × `h` on the page, `vb` in the drawing's own units. */
export const svg = (w: number, h: number, vb: string, children: ReactNode, par = 'xMidYMid meet') => (
  <svg width={w} height={h} viewBox={vb} preserveAspectRatio={par} style={{ display: 'block', overflow: 'visible' }}>
    {children}
  </svg>
);
