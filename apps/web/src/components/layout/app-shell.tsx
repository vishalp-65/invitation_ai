'use client';

import { clsx } from 'clsx';
import { LayoutGrid, Menu, Package, Palette, PanelLeftClose, PanelLeftOpen, Plus, Settings, ShieldCheck, Store, Users, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useCloseWatcher } from '@/lib/use-close-watcher';
import { useSwipeDismiss } from '@/lib/use-swipe-dismiss';
import { useMe } from '@/lib/hooks';
import { ThemeToggle } from '@/lib/theme';
import { Logo } from './logo';
import { Avatar, LocaleSwitch } from './site-header';
import { SidebarAccount } from './sidebar-account';

type NavKey = 'invitations' | 'guests' | 'ordersShort' | 'templates' | 'sell' | 'admin' | 'settings';
interface NavItem {
  key: NavKey;
  href: string;
  icon: LucideIcon;
  /** Which paths light this item up. */
  match: (p: string) => boolean;
}

const MAIN: NavItem[] = [
  { key: 'invitations', href: '/dashboard', icon: LayoutGrid, match: (p) => p === '/dashboard' || p.startsWith('/dashboard/events') },
  { key: 'guests', href: '/dashboard/guests', icon: Users, match: (p) => p.startsWith('/dashboard/guests') },
  { key: 'ordersShort', href: '/dashboard/payments', icon: Package, match: (p) => /^\/dashboard\/(payments|orders|checkout)/.test(p) },
  { key: 'templates', href: '/dashboard/designs', icon: Palette, match: (p) => p.startsWith('/dashboard/designs') || p.startsWith('/templates') },
];
const MORE: NavItem[] = [{ key: 'sell', href: '/designer', icon: Store, match: (p) => p.startsWith('/designer') }];
const ADMIN: NavItem = { key: 'admin', href: '/admin', icon: ShieldCheck, match: (p) => p.startsWith('/admin') };
const SETTINGS: NavItem = { key: 'settings', href: '/dashboard/settings', icon: Settings, match: (p) => p.startsWith('/dashboard/settings') };

const SIDEBAR_KEY = 'cardai-sidebar';
const DESKTOP = '(min-width: 1024px)';

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Collapsed state lives on <html data-sidebar> (set before paint by the boot script) and the
 * collapsed layout is pure CSS, so there's no flash; React state only feeds tooltips and labels.
 * Ctrl/⌘+B toggles it (ignored while typing).
 */
function useSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  // Read after mount (the server can't know the platform), so hydration matches.
  const [mac, setMac] = useState(false);
  useEffect(() => {
    setCollapsed(document.documentElement.dataset.sidebar === 'collapsed');
    setMac(isMac());
  }, []);
  const toggle = useCallback(() => {
    const next = document.documentElement.dataset.sidebar !== 'collapsed';
    setCollapsed(next);
    if (next) document.documentElement.dataset.sidebar = 'collapsed';
    else delete document.documentElement.dataset.sidebar;
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? 'collapsed' : 'open');
    } catch {
      /* storage blocked: still applies for this visit */
    }
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'b' || !(isMac() ? e.metaKey : e.ctrlKey) || e.shiftKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
      if (!window.matchMedia(DESKTOP).matches) return; // the rail is desktop-only
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);
  return { collapsed, toggle, kbd: mac ? { label: '⌘B', aria: 'Meta+B' } : { label: 'Ctrl+B', aria: 'Control+B' } };
}

/**
 * Drawer state below lg: closes on navigation, Esc and widening to desktop; locks page scroll
 * while open; moves focus into the drawer and back to the menu button on close.
 */
function useDrawer() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useCloseWatcher(open, close);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia(DESKTOP);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setOpen(false);
    };
    const onWide = () => {
      if (mq.matches) setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    mq.addEventListener('change', onWide);
    const back = trigger.current;
    const raf = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus());
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onWide);
      if (!mq.matches) back?.focus({ preventScroll: true });
    };
  }, [open]);
  // Swipe the drawer back toward its edge to close it (left in LTR, right in Urdu); it follows the finger.
  const swipe = useSwipeDismiss(() => (document.documentElement.dir === 'rtl' ? 'right' : 'left'), close);
  return { open, setOpen, close, trigger, panel, swipe };
}

/**
 * Signed-in frame. Everything lives in the sidebar: navigation, language, theme and the account
 * menu. From lg up it is a collapsible rail; below lg it is a drawer opened from a slim top bar,
 * with a bottom tab bar for the main destinations.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const rtl = useLocale() === 'ur';
  const pathname = usePathname();
  const { data: me } = useMe();
  const { collapsed, toggle, kbd } = useSidebar();
  const drawer = useDrawer();
  const more = me?.role === 'admin' ? [...MORE, ADMIN, SETTINGS] : [...MORE, SETTINGS];
  const current = [...MAIN, ...more].find((i) => i.match(pathname));
  // Labels shrink to tooltips only on the collapsed desktop rail; the drawer always shows them.
  const rail = collapsed && !drawer.open;

  return (
    <div className="app-frame app-ui min-h-dvh bg-ivory">
      {/* ---------------- Drawer backdrop (phones / tablets) ---------------- */}
      <div
        aria-hidden
        onClick={drawer.close}
        className={clsx(
          'fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 lg:hidden',
          drawer.open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      {/* ---------------- Sidebar: rail (lg+) / drawer (below) ---------------- */}
      <aside
        id="app-sidebar"
        ref={drawer.panel}
        aria-label={t('dashboard')}
        data-open={drawer.open ? '' : undefined}
        // Modal only while it's the open drawer; on desktop it's a plain landmark.
        role={drawer.open ? 'dialog' : undefined}
        aria-modal={drawer.open || undefined}
        {...(drawer.open ? drawer.swipe : {})}
        data-tip-side={rtl ? 'left' : 'right'}
        data-tip-delay="150"
        className="app-sidebar print:hidden fixed inset-y-0 start-0 z-50 flex touch-pan-y flex-col border-e border-ink/10 bg-surface lg:z-40"
      >
        <div className="sb-head flex h-14 shrink-0 items-center gap-2 border-b border-ink/10 px-5 lg:h-16">
          <Logo className="sb-label" />
          <Logo compact className="sb-mark" />
          <button
            type="button"
            data-autofocus
            onClick={drawer.close}
            aria-label={t('close')}
            className="-me-2 ms-auto grid size-9 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-mist hover:text-ink lg:hidden"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="px-3 pt-4">
          <Link
            href="/create"
            aria-label={rail ? t('newInvite') : undefined}
            data-tip={rail ? t('newInvite') : undefined}
            className="sb-item flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-on-primary transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.98]"
          >
            <Plus className="size-4 shrink-0" aria-hidden />
            <span className="sb-label">{t('newInvite')}</span>
          </Link>
        </div>

        <nav className="thin-scroll flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-4" aria-label="Dashboard">
          {MAIN.map((i) => (
            <SideLink key={i.key} item={i} label={t(i.key)} active={i.match(pathname)} collapsed={rail} />
          ))}
          <div className="my-3 h-px bg-ink/10" />
          {more.map((i) => (
            <SideLink key={i.key} item={i} label={t(i.key)} active={i.match(pathname)} collapsed={rail} />
          ))}
        </nav>

        <div className="flex flex-col gap-2 border-t border-ink/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {/* Quick preferences: language + theme, plus the rail toggle on desktop. */}
          <div className="sb-prefs flex items-center gap-1">
            <div className="sb-label min-w-0 flex-1">
              <LocaleSwitch />
            </div>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? t('expand') : t('collapse')}
              aria-expanded={!collapsed}
              aria-keyshortcuts={kbd.aria}
              data-tip={collapsed ? t('expand') : t('collapse')}
              data-tip-kbd={kbd.label}
              className="hidden size-9 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-mist hover:text-ink lg:grid"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-[1.1rem] rtl:-scale-x-100" aria-hidden />
              ) : (
                <PanelLeftClose className="size-[1.1rem] rtl:-scale-x-100" aria-hidden />
              )}
            </button>
          </div>
          <SidebarAccount collapsed={rail} />
        </div>
      </aside>

      {/* ---------------- Main column ---------------- */}
      {/* Inert behind the open drawer, so Tab and screen readers stay inside it. */}
      <div className="app-main flex min-h-dvh flex-col" inert={drawer.open}>
        {/* Slim top bar on phones / tablets only; the drawer holds everything else. */}
        <header className="sticky top-0 z-30 border-b border-ink/10 bg-ivory/85 backdrop-blur-xl lg:hidden print:hidden">
          <div className="flex h-14 items-center gap-1.5 px-2 sm:px-4">
            <button
              ref={drawer.trigger}
              type="button"
              onClick={() => drawer.setOpen(true)}
              aria-label={t('menu')}
              aria-expanded={drawer.open}
              aria-controls="app-sidebar"
              className="grid size-10 place-items-center rounded-lg text-ink transition-colors hover:bg-mist"
            >
              <Menu className="size-5" aria-hidden />
            </button>
            <Logo />
            <p className="sr-only">{current ? t(current.key) : t('dashboard')}</p>
            <button
              type="button"
              onClick={() => drawer.setOpen(true)}
              aria-label={t('account')}
              className="ms-auto rounded-full p-1 transition-colors hover:bg-mist"
            >
              <Avatar size="size-8" />
            </button>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-14">{children}</main>
      </div>

      {/* ---------------- Tab bar (phones / tablets); a page with its own `data-bottom-bar` replaces it ---------------- */}
      <nav
        aria-label="Dashboard"
        inert={drawer.open}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden print:hidden [.app-frame:has([data-bottom-bar])_&]:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-md grid-cols-[1fr_1fr_3.25rem_1fr_1fr] items-center">
          <TabLink item={MAIN[0]!} label={t('invitationsShort')} active={MAIN[0]!.match(pathname)} />
          <TabLink item={MAIN[1]!} label={t('guestsShort')} active={MAIN[1]!.match(pathname)} />
          <li className="grid place-items-center">
            <Link
              href="/create"
              aria-label={t('newInvite')}
              className="grid size-11 place-items-center rounded-full bg-primary text-on-primary transition-transform active:scale-95"
            >
              <Plus className="size-5" />
            </Link>
          </li>
          <TabLink item={MAIN[2]!} label={t('ordersShort')} active={MAIN[2]!.match(pathname)} />
          <TabLink item={SETTINGS} label={t('settingsShort')} active={SETTINGS.match(pathname)} />
        </ul>
      </nav>
    </div>
  );
}

function SideLink({ item, label, active, collapsed }: { item: NavItem; label: string; active: boolean; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      data-tip={collapsed ? label : undefined}
      className={clsx(
        'sb-item relative flex h-10 shrink-0 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm transition-colors',
        active ? 'bg-ink/[0.07] font-medium text-primary' : 'text-ink-soft hover:bg-ink/[0.04] hover:text-ink',
      )}
    >
      <Icon className="size-[1.1rem] shrink-0" aria-hidden />
      <span className="sb-label line-clamp-2 leading-snug">{label}</span>
    </Link>
  );
}

function TabLink({ item, label, active }: { item: NavItem; label: string; active: boolean }) {
  const Icon = item.icon;
  return (
    <li className="min-w-0">
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={clsx(
          'group/tab flex h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] transition-colors [&:lang(kn)]:text-[0.65rem] [&:lang(ml)]:text-[0.625rem] [&:lang(ta)]:text-[0.65rem]',
          active ? 'font-medium text-primary' : 'text-ink-soft',
        )}
      >
        {/* Active tab: the icon sits in a soft pill (easier to spot at a glance than a colour change). */}
        <span
          className={clsx(
            'grid h-7 w-12 place-items-center rounded-full transition-[background-color,transform] duration-200 ease-[var(--ease-out-quint)] group-active/tab:scale-90',
            active && 'bg-ink/[0.07]',
          )}
        >
          <Icon className="size-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
        </span>
        <span className="max-w-full truncate">{label}</span>
      </Link>
    </li>
  );
}
