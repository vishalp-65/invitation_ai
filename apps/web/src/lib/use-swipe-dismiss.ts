'use client';

import { useEffect, useMemo, useRef, type PointerEvent } from 'react';

/**
 * Swipe a side drawer back toward its edge to close it. The panel follows the finger (touch or
 * pen; a mouse never drags it) and either slides away or springs back on release. Vertical drags
 * are left to the browser, so scrolling the drawer's list never moves it: give the panel
 * `touch-action: pan-y` (Tailwind `touch-pan-y`) so sideways moves reach these handlers.
 *
 * `edge` is the side the drawer is attached to, and so the way it leaves.
 */
export function useSwipeDismiss(edge: 'left' | 'right' | (() => 'left' | 'right'), onDismiss: () => void) {
  const g = useRef<{ x: number; y: number; t: number; id: number; locked: boolean; dx: number } | null>(null);
  const edgeRef = useRef(edge);
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    edgeRef.current = edge;
    dismissRef.current = onDismiss;
  });

  return useMemo(() => {
    const dir = () => {
      const e = edgeRef.current;
      return (typeof e === 'function' ? e() : e) === 'left' ? -1 : 1;
    };
    const finish = (el: HTMLElement, close: boolean) => {
      el.style.transition = 'transform 0.22s var(--ease-out-quint)';
      el.style.transform = close ? `translate3d(${dir() * 100}%, 0, 0)` : '';
      setTimeout(() => {
        if (close) dismissRef.current();
        // Back to the stylesheet's own open / closed transforms.
        requestAnimationFrame(() => {
          el.style.transition = '';
          el.style.transform = '';
        });
      }, 200);
    };
    return {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (!e.isPrimary || e.pointerType === 'mouse') return;
        g.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, locked: false, dx: 0 };
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const s = g.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (!s.locked) {
          if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
            g.current = null; // a scroll, not a swipe
            return;
          }
          if (Math.abs(dx) < 8 || Math.sign(dx) !== dir()) return;
          s.locked = true;
          e.currentTarget.setPointerCapture(s.id);
          e.currentTarget.style.transition = 'none';
        }
        // Only toward the edge; a pull the other way barely moves (rubber band).
        s.dx = dir() * dx > 0 ? dx : dx * 0.15;
        e.currentTarget.style.transform = `translate3d(${s.dx}px, 0, 0)`;
      },
      onPointerUp(e: PointerEvent<HTMLElement>) {
        const s = g.current;
        g.current = null;
        if (!s?.locked) return;
        const el = e.currentTarget;
        if (el.hasPointerCapture(s.id)) el.releasePointerCapture(s.id);
        const dist = dir() * s.dx;
        const velocity = dist / Math.max(1, performance.now() - s.t);
        finish(el, dist > el.offsetWidth * 0.3 || (dist > 30 && velocity > 0.45));
      },
      onPointerCancel(e: PointerEvent<HTMLElement>) {
        const s = g.current;
        g.current = null;
        if (s?.locked) finish(e.currentTarget, false);
      },
    };
  }, []);
}
