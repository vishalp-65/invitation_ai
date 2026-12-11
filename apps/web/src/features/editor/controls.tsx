'use client';

import { useL } from '@/lib/use-l';
import { clsx } from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { tip } from '@/components/ui/tooltip';
import { ColorPicker as SharedColorPicker } from '@/components/design-controls/color-picker';
import { useEditor } from './store';

/** Slider + number box that records one undo step per drag. */
export function Slider({ label, value, min, max, step = 1, onChange, suffix = '' }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix?: string }) {
  const s = useEditor.getState;
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-sm font-medium text-ink-soft">
        {label}
        <span className="flex items-center gap-1">
          <input
            type="number"
            className="w-16 rounded-md border border-ink/10 bg-ink/[0.02] px-1.5 py-0.5 text-right text-sm tabular-nums touch:h-9 touch:w-[4.5rem] touch:text-base text-ink focus:border-primary focus:outline-none"
            value={Math.round(value * 100) / 100}
            min={min}
            max={max}
            step={step}
            onFocus={() => s().begin()}
            onBlur={() => s().end()}
            onChange={(e) => e.target.value !== '' && onChange(Math.min(max, Math.max(min, Number(e.target.value))))}
            aria-label={`${label} value`}
          />
          {suffix && <span className="w-3 text-xs">{suffix}</span>}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={() => s().begin()}
        onPointerUp={() => s().end()}
        // A touch that turns into a scroll cancels instead of lifting: close the undo step either way.
        onPointerCancel={() => s().end()}
        onLostPointerCapture={() => s().end()}
        onBlur={() => s().end()}
        onKeyUp={() => s().end()}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range"
        style={{ '--pct': `${pct}%` } as React.CSSProperties}
        aria-valuetext={`${value}${suffix}`}
      />
    </label>
  );
}

/** Compact labelled number input (X / Y / W / H). Commits on Enter/blur; arrow keys step (Shift ×10). */
export function NumberField({ label, value, onChange, min = -Infinity, max = Infinity, disabled }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    setDraft(null);
    if (Number.isFinite(n) && n !== value) onChange(Math.min(max, Math.max(min, Math.round(n))));
  };
  return (
    <label className={clsx('flex h-10 items-center gap-1.5 rounded-lg border border-ink/10 bg-ink/[0.02] px-2 focus-within:border-primary touch:h-11', disabled && 'opacity-50')}>
      <span className="text-xs font-medium text-ink-soft">{label}</span>
      <input
        inputMode="numeric"
        disabled={disabled}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.-]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const d = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
            setDraft(null);
            onChange(Math.min(max, Math.max(min, value + d)));
          }
        }}
        className="w-full min-w-0 bg-transparent text-sm tabular-nums outline-none touch:h-full touch:text-base"
        aria-label={label}
      />
    </label>
  );
}

export function Seg<T extends string>({ options, value, onChange, label, scroll = false }: { options: Array<{ v: T; label: ReactNode; title?: string }>; value: T; onChange: (v: T) => void; label?: string; scroll?: boolean }) {
  const L = useL();
  return (
    <div role="radiogroup" aria-label={label} className={clsx('flex gap-1.5', scroll ? 'w-max' : 'flex-wrap')}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={o.v === value}
          {...(o.title ? tip(o.title) : {})}
          onClick={() => onChange(o.v)}
          className={clsx(
            'flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 border px-2.5 touch:h-11 touch:min-w-11 text-sm transition-colors duration-100',
            o.v === value ? 'border-ink bg-ink text-ivory' : 'border-ink/10 bg-transparent text-ink hover:border-ink/40',
          )}
        >
          {L(o.label)}
        </button>
      ))}
    </div>
  );
}

/** Inspector group. Collapsible when `onToggle` is given. */
export function Section({ title, children, collapsed, onToggle, action }: { title: string; children: ReactNode; collapsed?: boolean; onToggle?: () => void; action?: ReactNode }) {
  return (
    <section className="border-b border-ink/10 px-4 py-4 last:border-0">
      <div className="flex items-center justify-between gap-2">
        {onToggle ? (
          <button type="button" onClick={onToggle} aria-expanded={!collapsed} className="-mx-1 flex flex-1 items-center justify-between rounded-md px-1 py-0.5 text-left hover:text-ink touch:py-2">
            <h3 className="font-mono text-[0.6875rem] font-normal uppercase tracking-[0.08em] text-ink-soft">{title}</h3>
            <ChevronDown className={clsx('size-4 text-ink-soft transition-transform duration-150', collapsed && '-rotate-90')} />
          </button>
        ) : (
          <h3 className="font-mono text-[0.6875rem] font-normal uppercase tracking-[0.08em] text-ink-soft">{title}</h3>
        )}
        {action}
      </div>
      {!collapsed && <div className="mt-3 flex flex-col gap-3">{children}</div>}
    </section>
  );
}

/** Calls `onVisible` once when the element scrolls into view (lazy font previews). */
export function useOnVisible<T extends HTMLElement>(onVisible: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting) {
        onVisible();
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

/** The shared colour picker, with a native-picker drag recorded as one undo step. */
export function ColorPicker(props: { value: string; onChange: (c: string) => void; docColors?: string[] }) {
  const s = useEditor.getState;
  return <SharedColorPicker {...props} onBegin={() => s().begin()} onEnd={() => s().end()} />;
}
