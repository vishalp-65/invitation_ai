'use client';

import { designPaidUses, FREE_DESIGN, PAID_KEY_LABELS, type PaidKey, type SyncDesignConflict } from '@cardai/shared';
import { clsx } from 'clsx';
import { Crown, Laptop, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Dialog } from '@/components/ui/dialog';
import { useL } from '@/lib/use-l';
import { useEditor } from './store';

/** Paid keys the open design uses, as a stable string (so the badge only redraws when it changes). */
function usePaidKeys(): PaidKey[] {
  const key = useEditor((s) => designPaidUses(s.doc, s.paidAllowance).keys.join(','));
  return key ? (key.split(',') as PaidKey[]) : [];
}

/** Small "PRO" mark on premium stickers, fonts, backgrounds and effects in the panels. */
export function ProMark({ className }: { className?: string }) {
  const L = useL();
  return (
    <span className={clsx('pointer-events-none inline-flex items-center gap-0.5 rounded bg-gold/90 px-1 py-px font-mono text-[0.5625rem] font-semibold uppercase leading-none text-ink', className)} aria-label={L('Premium')}>
      <Crown className="size-2.5" aria-hidden /> Pro
    </span>
  );
}

/**
 * Header chip shown once the design uses something paid: what it is (each line jumps to the
 * layer that uses it), and that the free preview stays watermarked until an output is unlocked.
 * Hidden when the invitation already owns HD files.
 */
export function PaidBadge({ features, onUnlock }: { features: string[]; onUnlock: () => void }) {
  const L = useL();
  const keys = usePaidKeys();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const owned = features.includes('image_hd');

  // Say it once, when an edit first makes the design premium (not when opening one that already is).
  const seen = useRef<Set<PaidKey> | null>(null);
  useEffect(() => {
    if (owned) return;
    if (!seen.current) {
      seen.current = new Set(keys);
      return;
    }
    const fresh = keys.filter((k) => !seen.current!.has(k));
    for (const k of fresh) seen.current.add(k);
    if (fresh.length)
      toast(L('Now a premium design: {what}', { what: L(PAID_KEY_LABELS[fresh[0]!]).toLowerCase() }), {
        description: L('Keep designing for free. You only pay to download or share this design.'),
        id: 'paid-design',
      });
  }, [keys, owned, L]);

  // A tap anywhere else closes it (touch screens have no mouse-leave).
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    // Escape closes it (and only it: the editor's own Escape would also drop the selection).
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      box.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  if (!keys.length || owned) return null;

  const show = (key: PaidKey) => {
    const st = useEditor.getState();
    const use = designPaidUses(st.doc, st.paidAllowance).uses.find((u) => u.key === key);
    if (!use) return;
    st.setPage(use.page);
    if (use.id) st.select(use.id);
    setOpen(false);
  };

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1 whitespace-nowrap font-mono text-[0.6875rem] text-gold-deep hover:underline">
        <Crown className="size-3" /> {L('Premium design')}
      </button>
      {open && (
        <div className="menu absolute left-0 top-full z-40 mt-2 w-72 origin-top-left animate-[pop-in_0.1s_ease-out] p-3">
          <p className="text-sm font-medium">{L('Your design uses')}</p>
          <ul className="mt-1.5 flex flex-col gap-0.5 text-sm text-ink-soft">
            {keys.map((k) => (
              <li key={k}>
                <button type="button" onClick={() => show(k)} className="flex min-h-9 w-full items-center gap-1.5 rounded-md px-1.5 text-left hover:bg-ink/5 hover:text-ink">
                  <Crown className="size-3 shrink-0 text-gold-deep" />
                  <span className="flex-1">{L(PAID_KEY_LABELS[k])}</span>
                  <span className="text-xs text-ink-soft">{L('Show')}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-soft">
            {L('Keep designing for free. To download or share it, unlock the image, PDF, video or website for this invitation.')}{' '}
            {L('Free designs can use {p} of your photos and {n} pages.', { p: FREE_DESIGN.photos, n: FREE_DESIGN.pages })}
          </p>
          <button type="button" onClick={() => (setOpen(false), onUnlock())} className="mt-3 h-9 w-full rounded-lg bg-primary text-sm font-medium text-on-primary hover:bg-primary-hover">
            {L('See unlock options')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Asked when the design was saved from another device since this one last synced. */
export function ConflictDialog({ conflict, onResolve }: { conflict: SyncDesignConflict | null; onResolve: (c: 'mine' | 'theirs') => void }) {
  const L = useL();
  return (
    <Dialog open={Boolean(conflict)} onClose={() => undefined} title={L('This design changed on another device')}>
      <div className="flex flex-col gap-3 p-6">
        <p className="text-sm text-ink-soft">{L('It was saved somewhere else while you were editing here. Which copy should we keep?')}</p>
        <button type="button" onClick={() => onResolve('mine')} className="flex h-12 items-center justify-center gap-2 rounded-lg bg-primary font-medium text-on-primary hover:bg-primary-hover">
          <Smartphone className="size-4" /> {L('Keep this copy')}
        </button>
        {conflict?.design && (
          <button type="button" onClick={() => onResolve('theirs')} className="flex h-12 items-center justify-center gap-2 rounded-lg border border-ink/15 font-medium hover:border-ink/40">
            <Laptop className="size-4" /> {L('Use the other saved copy')}
          </button>
        )}
        <p className="text-xs text-ink-soft">{L('The copy you don’t keep is replaced. You can still undo changes in this editor.')}</p>
      </div>
    </Dialog>
  );
}

/** One line under premium controls: try it free, pay only for the downloaded or shared file. */
export function ProNote({ children }: { children?: ReactNode }) {
  const L = useL();
  return (
    <p className="flex items-center gap-1.5 text-xs text-ink-soft">
      <ProMark /> {children ?? L('Free to try. Unlock the card or video to download it.')}
    </p>
  );
}

/**
 * How much of the free allowance the design uses (Photos and Pages panels), so a host can stay
 * within it on purpose instead of finding out at download. Hidden once HD files are owned.
 */
export function FreeMeter({ kind, features }: { kind: 'photos' | 'pages'; features: string[] }) {
  const L = useL();
  const used = useEditor((s) => (kind === 'photos' ? designPaidUses(s.doc, s.paidAllowance).photos : (s.doc?.pages.length ?? 0)));
  const allowancePages = useEditor((s) => s.paidAllowance?.pages ?? 0);
  if (features.includes('image_hd')) return null;
  const free = kind === 'photos' ? FREE_DESIGN.photos : Math.max(FREE_DESIGN.pages, allowancePages);
  const over = used > free;
  const label = over
    ? kind === 'photos'
      ? L('Your photos: {n} ({free} free)', { n: used, free })
      : L('Pages: {n} ({free} free)', { n: used, free })
    : kind === 'photos'
      ? L('Your photos: {n} of {free} free', { n: used, free })
      : L('Pages: {n} of {free} free', { n: used, free });
  return (
    <div className="flex flex-col gap-1.5" role="status">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={clsx(over ? 'text-gold-deep' : 'text-ink-soft')}>{label}</span>
        {over && <ProMark />}
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
        <div className={clsx('h-full rounded-full', over ? 'bg-gold' : 'bg-primary')} style={{ width: `${Math.min(100, (used / free) * 100)}%` }} />
      </div>
      {over && (
        <p className="text-xs text-ink-soft">
          {kind === 'photos'
            ? L('More than {free} of your own photos makes this a premium design. Keep designing for free; you pay only to download or share it.', { free })
            : L('More than {free} pages makes this a premium design. Keep designing for free; you pay only to download or share it.', { free })}
        </p>
      )}
    </div>
  );
}
