'use client';

import { clsx } from 'clsx';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One-item-at-a-time pager on the browser's own scroll-snap: a finger (phone, tablet, touch laptop)
 * drags it with native momentum and rubber-banding, a trackpad swipes it sideways, and a mouse can
 * drag it too. `index` stays controlled so arrows, dots and thumbnails outside drive the same pager.
 *
 * Only the current item and its neighbours mount (plus any already visited), so a long set of
 * heavy pages costs no more than three.
 */
export function PageSwiper<T>({
  items,
  index,
  onIndexChange,
  render,
  getKey,
  label,
  className,
  slideClassName,
  mountRadius = 1,
  placeholder,
}: {
  items: readonly T[];
  index: number;
  onIndexChange: (i: number) => void;
  render: (item: T, i: number, active: boolean) => ReactNode;
  getKey: (item: T, i: number) => string;
  /** Accessible name of the carousel ("Pages", "Photos"). */
  label: string;
  className?: string;
  slideClassName?: string;
  /** How many neighbours on each side mount ahead of being seen. */
  mountRadius?: number;
  /** Shown in a slide that has not mounted yet (keeps its size). */
  placeholder?: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  /** Set while a programmatic scroll heads for an item, so passing items don't get reported. */
  const target = useRef<number | null>(null);
  const reported = useRef(index);
  const frame = useRef(0);
  const drag = useRef<{ x: number; left: number; from: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);
  const restoreTimer = useRef(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([index]));
  const n = items.length;

  const geometry = () => {
    const el = track.current!;
    const w = el.clientWidth || 1;
    const sign = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    return { el, w, sign, pos: Math.abs(el.scrollLeft) / w };
  };

  const scrollToIndex = useCallback((i: number, smooth: boolean) => {
    if (!track.current) return;
    const { el, w, sign, pos } = geometry();
    if (Math.abs(pos - i) < 0.01) return;
    target.current = i;
    el.scrollTo({ left: sign * i * w, behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
  }, []);

  // First paint: sit on the starting item without an animation.
  useIsoLayoutEffect(() => {
    scrollToIndex(index, false);
    target.current = null;
  }, []);

  // Index changed from outside (arrow, dot, thumbnail): glide there.
  useEffect(() => {
    if (index === reported.current) return;
    reported.current = index;
    scrollToIndex(index, true);
  }, [index, scrollToIndex]);

  useEffect(() => {
    setSeen((s) => (s.has(index) ? s : new Set(s).add(index)));
  }, [index]);

  // Width changes (rotation, window resize, dialog opening): stay on the same item.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const { w, sign } = geometry();
      el.scrollTo({ left: sign * reported.current * w, behavior: 'instant' });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const settle = useCallback(() => {
    frame.current = 0;
    if (!track.current || drag.current?.moved) return;
    const { pos } = geometry();
    if (target.current !== null) {
      if (Math.abs(pos - target.current) < 0.02) target.current = null;
      return;
    }
    const i = Math.max(0, Math.min(n - 1, Math.round(pos)));
    if (i !== reported.current) {
      reported.current = i;
      onIndexChange(i);
    }
  }, [n, onIndexChange]);

  const onScroll = () => {
    if (!frame.current) frame.current = requestAnimationFrame(settle);
  };
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(restoreTimer.current);
    },
    [],
  );

  // A finger or wheel takes over from an in-flight programmatic glide.
  const takeOver = () => {
    target.current = null;
  };

  // Mouse drag (desktop / touch laptops with a mouse). Touch and pen scroll natively.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    takeOver();
    // A drag that ended in pointercancel sends no click: don't let its skip eat the next real one.
    suppressClick.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0 || n < 2) return;
    // A new drag cancels the last one's pending snap restore.
    if (restoreTimer.current) {
      clearTimeout(restoreTimer.current);
      restoreTimer.current = 0;
      track.current!.style.scrollSnapType = '';
    }
    drag.current = { x: e.clientX, left: track.current!.scrollLeft, from: reported.current, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      track.current!.setPointerCapture(d.id);
      track.current!.style.scrollSnapType = 'none';
    }
    if (d.moved) track.current!.scrollLeft = d.left - dx;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const el = track.current!;
    if (el.hasPointerCapture(d.id)) el.releasePointerCapture(d.id);
    suppressClick.current = true;
    const { w, sign } = geometry();
    const dx = (e.clientX - d.x) * sign;
    const next = Math.abs(dx) > Math.min(60, w * 0.15) ? Math.max(0, Math.min(n - 1, d.from + (dx < 0 ? 1 : -1))) : d.from;
    reported.current = next;
    if (next !== d.from) onIndexChange(next);
    target.current = next;
    // Snapping stays off until the glide lands, or turning it back on would jump to the nearest item.
    const restore = () => {
      el.removeEventListener('scrollend', restore);
      clearTimeout(restoreTimer.current);
      restoreTimer.current = 0;
      el.style.scrollSnapType = '';
      target.current = null;
    };
    el.addEventListener('scrollend', restore, { once: true });
    restoreTimer.current = window.setTimeout(restore, 700);
    el.scrollTo({ left: sign * next * w, behavior: reducedMotion() ? 'instant' : 'smooth' });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next: number | null = null;
    if (e.key === fwd) next = Math.min(n - 1, index + 1);
    if (e.key === back) next = Math.max(0, index - 1);
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = n - 1;
    if (next === null || next === index) return;
    e.preventDefault();
    onIndexChange(next);
  };

  return (
    <div
      ref={track}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={n > 1 ? 0 : -1}
      onScroll={onScroll}
      onWheel={takeOver}
      onTouchStart={takeOver}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      onKeyDown={onKeyDown}
      className={clsx('swiper flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain outline-none focus-visible:ring-2 focus-visible:ring-primary', n > 1 && 'cursor-grab active:cursor-grabbing', className)}
    >
      {items.map((item, i) => {
        const mounted = Math.abs(i - index) <= mountRadius || seen.has(i);
        return (
          <div
            key={getKey(item, i)}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${n}`}
            aria-hidden={i !== index || undefined}
            inert={i !== index || undefined}
            className={clsx('w-full shrink-0 snap-center snap-always', slideClassName)}
          >
            {mounted ? render(item, i, i === index) : placeholder}
          </div>
        );
      })}
    </div>
  );
}

/** Small page dots under a pager: a wide pill marks the current one. Each has a 44px tap area. */
export function PagerDots({ count, index, onSelect, label }: { count: number; index: number; onSelect: (i: number) => void; label: (i: number) => string }) {
  if (count < 2) return null;
  return (
    <div className="flex items-center justify-center">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelect(i)}
          aria-label={label(i)}
          aria-current={i === index}
          className="group/dot grid h-8 min-w-6 place-items-center px-1 touch:h-11 touch:min-w-8"
        >
          <span className="block h-2 w-2 rounded-full bg-line transition-[width,background-color] duration-300 ease-[var(--ease-out-quint)] group-aria-[current=true]/dot:w-6 group-aria-[current=true]/dot:bg-primary" />
        </button>
      ))}
    </div>
  );
}
