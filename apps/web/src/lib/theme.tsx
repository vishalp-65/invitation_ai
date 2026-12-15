'use client';

import { clsx } from 'clsx';
import { Monitor, Moon, Sun } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { LIGHT_ONLY, THEME_KEY as KEY } from './theme-boot';

export type ThemePref = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';

export function isLightOnly(pathname: string) {
  return LIGHT_ONLY.test(pathname);
}

// ---- tiny external store (no context, no re-render cascade)
const listeners = new Set<() => void>();
/** First visit follows the phone/OS light or dark setting (user choice, 2026-12-10). */
let pref: ThemePref = 'system';
let loaded = false;

function readPref(): ThemePref {
  if (!loaded && typeof window !== 'undefined') {
    loaded = true;
    try {
      const v = localStorage.getItem(KEY);
      if (v === 'light' || v === 'dark' || v === 'system') pref = v;
    } catch {
      /* storage blocked */
    }
  }
  return pref;
}

function systemDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolve(p: ThemePref, pathname: string): Theme {
  if (isLightOnly(pathname)) return 'light';
  return p === 'dark' || (p === 'system' && systemDark()) ? 'dark' : 'light';
}

function apply(theme: Theme) {
  const root = document.documentElement;
  // The phone's browser bar follows the chosen theme, not the OS one the <meta> media queries see.
  // Done before the early return: on load the boot script has already set data-theme, and a route
  // change can bring a page's own theme-color back (the editor's).
  const bar = theme === 'dark' ? '#050608' : '#F7F6F2';
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.getAttribute('content') !== bar && m.setAttribute('content', bar));
  if (root.dataset.theme === theme) return;
  // Swap without every element animating its colours (keeps the switch instant).
  root.setAttribute('data-theme-switching', '');
  root.dataset.theme = theme;
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-theme-switching')));
}

export function setThemePref(next: ThemePref) {
  pref = next;
  loaded = true;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked: still applies for this visit */
  }
  apply(resolve(next, location.pathname));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(subscribe, readPref, () => 'system');
}

/** Keeps <html data-theme> in sync with route changes and the OS setting. Mount once. */
export function ThemeSync() {
  const pathname = usePathname();
  const p = useThemePref();
  useEffect(() => {
    apply(resolve(p, pathname));
    if (p !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply(resolve('system', location.pathname));
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [p, pathname]);
  return null;
}

const ORDER: ThemePref[] = ['light', 'dark', 'system'];
const META: Record<ThemePref, { label: string; icon: typeof Sun }> = {
  light: { label: 'Light', icon: Sun },
  dark: { label: 'Dark', icon: Moon },
  system: { label: 'System', icon: Monitor },
};

/** Icon button that cycles Light → Dark → System. Hidden on light-only pages. */
export function ThemeToggle({ className, compact }: { className?: string; compact?: boolean }) {
  const p = useThemePref();
  const pathname = usePathname();
  if (isLightOnly(pathname)) return null;
  const next = ORDER[(ORDER.indexOf(p) + 1) % ORDER.length]!;
  const Icon = META[p].icon;
  return (
    <button
      type="button"
      onClick={() => setThemePref(next)}
      aria-label={`Theme: ${META[p].label}. Switch to ${META[next].label}`}
      data-tip={`Theme: ${META[p].label}`}
      data-tip-kbd={`→ ${META[next].label}`}
      className={clsx('grid place-items-center text-ink-soft transition-colors hover:bg-mist hover:text-ink', compact ? 'size-9 rounded-lg' : 'size-10 rounded-full', className)}
    >
      <Icon className="size-[1.15rem]" />
    </button>
  );
}

/**
 * Segmented Light / Dark / System picker (settings menus). Radio-group keyboard pattern: one tab
 * stop (the selected option), arrow keys move and select.
 */
export function ThemeSegmented() {
  const p = useThemePref();
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = ORDER[(ORDER.indexOf(p) + step + ORDER.length) % ORDER.length]!;
    setThemePref(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Theme" onKeyDown={onKey} className="inline-flex rounded-[var(--radius-control)] border border-ink/15 p-0.5">
      {ORDER.map((o) => {
        const Icon = META[o].icon;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            data-value={o}
            aria-checked={p === o}
            tabIndex={p === o ? 0 : -1}
            onClick={() => setThemePref(o)}
            className="flex h-8 items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-3 text-[0.8125rem] text-ink-soft transition-colors duration-200 hover:text-ink aria-checked:bg-ink/[0.08] aria-checked:text-ink in-[.app-ui]:aria-checked:bg-primary/12 in-[.app-ui]:aria-checked:text-primary"
          >
            <Icon className="size-3.5" strokeWidth={1.75} />
            {META[o].label}
          </button>
        );
      })}
    </div>
  );
}
