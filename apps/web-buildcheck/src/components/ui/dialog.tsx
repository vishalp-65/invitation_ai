'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react';

/**
 * Phones show a dialog as a bottom sheet: dragging its header down follows the finger, and a long
 * or quick enough pull closes it (a short one springs back). Larger screens ignore it.
 */
function useSheetDrag(ref: RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const start = useRef<{ y: number; t: number; id: number; moved: boolean } | null>(null);
  const dy = useRef(0);
  const sheet = () => window.matchMedia('(max-width: 639px)').matches;
  return {
    down(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.pointerType === 'mouse' || !sheet()) return;
      start.current = { y: e.clientY, t: performance.now(), id: e.pointerId, moved: false };
      dy.current = 0;
    },
    move(e: PointerEvent<HTMLElement>) {
      const s = start.current;
      const el = ref.current;
      if (!s || !el) return;
      const d = Math.max(0, e.clientY - s.y);
      if (!s.moved && d < 6) return;
      if (!s.moved) {
        s.moved = true;
        e.currentTarget.setPointerCapture(s.id);
        el.style.transition = 'none';
      }
      dy.current = d;
      el.style.transform = `translate3d(0, ${d}px, 0)`;
    },
    up(e: PointerEvent<HTMLElement>) {
      const s = start.current;
      const el = ref.current;
      start.current = null;
      if (!s?.moved || !el) return;
      if (e.currentTarget.hasPointerCapture(s.id)) e.currentTarget.releasePointerCapture(s.id);
      const velocity = dy.current / Math.max(1, performance.now() - s.t);
      const close = dy.current > Math.min(140, el.offsetHeight * 0.25) || (dy.current > 30 && velocity > 0.5);
      el.style.transition = 'transform 0.22s var(--ease-out-quint)';
      el.style.transform = close ? 'translate3d(0, 100%, 0)' : '';
      const reset = () => {
        el.style.transition = '';
        el.style.transform = '';
      };
      if (close) {
        setTimeout(() => {
          onClose();
          // The sheet is closed by now; clear the inline styles for the next open.
          requestAnimationFrame(reset);
        }, 200);
      } else {
        setTimeout(reset, 240);
      }
    },
  };
}

/**
 * Native <dialog>: focus trap, Esc and focus return for free; slides up as a sheet on phones.
 * Page scroll is locked while it's open.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  focusField = true,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Move focus to the first field on open (off for filter sheets and previews). */
  focusField?: boolean;
  size?: 'md' | 'lg';
}) {
  const t = useTranslations('common');
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  /** Only a press that starts AND ends on the backdrop closes it, so drag-selecting text out of a field doesn't. */
  const pressedBackdrop = useRef(false);
  const sheetDrag = useSheetDrag(ref, onClose);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // showModal() focuses the first button (Close); put the cursor in the first field instead.
      if (focusField) el.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select')?.focus();
    }
    if (!open && el.open) el.close();
  }, [open, focusField]);

  // Lock page scroll behind the modal. Pad by the scrollbar's width (0 on overlay scrollbars and on
  // pages that don't scroll) so the page doesn't jump sideways on Windows.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    const prev = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };
    root.style.overflow = 'hidden';
    if (gap > 0) root.style.paddingRight = `${gap}px`;
    return () => {
      root.style.overflow = prev.overflow;
      root.style.paddingRight = prev.paddingRight;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={(e) => (pressedBackdrop.current = e.target === ref.current)}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === ref.current) onClose();
        pressedBackdrop.current = false;
      }}
      className={`fixed m-0 mt-auto w-full max-w-none animate-[sheet-up_0.2s_var(--ease-out-quint)] rounded-t-[var(--radius-card)] border border-ink/15 bg-ivory p-0 text-start whitespace-normal text-ink backdrop:bg-[var(--color-overlay)] sm:m-auto sm:rounded-[var(--radius-card)] ${size === 'lg' ? 'sm:max-w-4xl' : 'sm:max-w-lg'}`}
    >
      {/* Phones: the sheet's grab handle (drag the header down to close). */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1.5 flex justify-center sm:hidden">
        <span className="h-1 w-10 rounded-full bg-ink/20" />
      </div>
      <div
        className="flex touch-none items-center justify-between gap-4 border-b border-ink/10 px-6 py-4 sm:touch-auto"
        onPointerDown={sheetDrag.down}
        onPointerMove={sheetDrag.move}
        onPointerUp={sheetDrag.up}
        onPointerCancel={sheetDrag.up}
      >
        <h2 id={titleId} className="min-w-0 text-balance break-words text-2xl">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-ink/10 text-ink-soft transition-colors hover:border-ink/30 hover:text-ink"
          aria-label={t('close')}
        >
          <X className="size-4.5" aria-hidden />
        </button>
      </div>
      <div className={`overflow-y-auto overscroll-contain px-6 py-6 max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] ${size === 'lg' ? 'max-h-[85dvh]' : 'max-h-[75dvh]'}`}>{children}</div>
    </dialog>
  );
}
