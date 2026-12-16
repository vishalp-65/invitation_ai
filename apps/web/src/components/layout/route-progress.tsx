'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

type Phase = 'idle' | 'loading' | 'done';

/** Wait this long before showing the bar, so instant (prefetched) navigations never flash it. */
const SHOW_AFTER_MS = 120;
/** If a click never turns into a navigation (blocked, same page, error), hide the bar after this. */
const GIVE_UP_MS = 12_000;

/** Is this click an in-app navigation the router will handle (not a new tab, download or hash jump)? */
function isRouteClick(e: MouseEvent): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.('a[href]');
  if (!(a instanceof HTMLAnchorElement)) return false;
  if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return false;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return false;
  return url.pathname !== location.pathname || url.search !== location.search;
}

function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<Phase>('idle');
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // Start on in-app link clicks and back/forward.
  useEffect(() => {
    const start = () => {
      clear();
      timers.current.push(
        window.setTimeout(() => setPhase('loading'), SHOW_AFTER_MS),
        window.setTimeout(() => setPhase('idle'), GIVE_UP_MS),
      );
    };
    const onClick = (e: MouseEvent) => isRouteClick(e) && start();
    document.addEventListener('click', onClick);
    window.addEventListener('popstate', start);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', start);
      clear();
    };
  }, []);

  // The new URL has rendered: finish the bar, then hide it.
  useEffect(() => {
    clear();
    setPhase((p) => (p === 'idle' ? 'idle' : 'done'));
    timers.current.push(window.setTimeout(() => setPhase('idle'), 320));
  }, [pathname, search]);

  return (
    <div
      aria-hidden
      data-phase={phase}
      className="route-progress pointer-events-none fixed inset-x-0 top-0 z-[200] h-0.5 origin-left bg-primary"
    />
  );
}

/** Thin top bar while a page is loading after a link click. No library; CSS does the motion. */
export function RouteProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
