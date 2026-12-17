'use client';

import { clsx } from 'clsx';
import { ChevronsUpDown, Languages, LogOut, Settings } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Select } from '@/components/ui/select';
import { useLogout, useMe } from '@/lib/hooks';
import { isLightOnly, ThemeSegmented } from '@/lib/theme';
import { Avatar, menuKeys, useDismiss, useSwitchLocale } from './site-header';

/**
 * Account card at the foot of the app sidebar: avatar, name and email; opens an upward menu with
 * settings and sign-out. On the collapsed rail (where the quick language/theme row is hidden)
 * the menu also carries language and theme, so nothing is lost when the rail is narrow.
 */
export function SidebarAccount({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations('nav');
  const { data: me, isLoading } = useMe();
  const logout = useLogout();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useSwitchLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);
  useEffect(() => setOpen(false), [pathname]);

  if (!me) return isLoading ? <div className="skeleton h-12 rounded-[var(--radius-control)]" aria-hidden /> : null;
  const name = me.name?.trim() || t('account');

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={collapsed ? t('account') : undefined}
        data-tip={collapsed && !open ? name : undefined}
        className={clsx(
          'sb-item flex h-12 w-full items-center gap-2.5 rounded-[var(--radius-control)] border px-2 text-start transition-colors',
          open ? 'border-ink/20 bg-ink/[0.04]' : 'border-transparent hover:border-ink/10 hover:bg-ink/[0.03]',
        )}
      >
        <Avatar size="size-8" />
        <span className="sb-label min-w-0 flex-1 flex-col leading-tight">
          <span className="block truncate text-sm font-medium text-ink">{name}</span>
          {me.email && <span className="block truncate text-xs text-ink-soft">{me.email}</span>}
        </span>
        <ChevronsUpDown className="sb-label size-4 shrink-0 text-ink-soft" aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('account')}
          onKeyDown={menuKeys}
          className="menu absolute bottom-full start-0 z-50 mb-2 w-[min(18rem,calc(100vw-1.5rem))] origin-bottom animate-[sheet-in_0.18s_var(--ease-out-quint)]"
        >
          <div className="flex items-center gap-3 px-2.5 pb-3 pt-2">
            <Avatar size="size-10" />
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              {me.email && <p className="truncate text-sm text-ink-soft">{me.email}</p>}
            </div>
          </div>
          <div className="menu-sep" />
          {collapsed && (
            <>
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm">
                <span className="inline-flex items-center gap-1.5 text-ink-soft">
                  <Languages className="size-3.5" aria-hidden /> {t('language')}
                </span>
                <Select variant="plain" aria-label={t('language')} value={locale.locale} onChange={(e) => locale.setLocale(e.target.value)} menuClassName="min-w-36">
                  {locale.options.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
              {!isLightOnly(pathname) && (
                <div className="flex flex-col gap-1.5 px-2.5 py-1.5 text-sm">
                  <span className="text-ink-soft">{t('theme')}</span>
                  <ThemeSegmented />
                </div>
              )}
              <div className="menu-sep" />
            </>
          )}
          <Link href="/dashboard/settings" role="menuitem" onClick={close} className="menu-item">
            <Settings className="size-4 text-ink-soft" aria-hidden />
            {t('settings')}
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={logout.isPending}
            onClick={() => logout.mutate(undefined, { onSuccess: () => router.push('/') })}
            className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-start text-sm font-medium text-sindoor transition-colors hover:bg-sindoor/10 disabled:opacity-60"
          >
            <LogOut className="size-4" aria-hidden /> {t('logout')}
          </button>
        </div>
      )}
    </div>
  );
}
