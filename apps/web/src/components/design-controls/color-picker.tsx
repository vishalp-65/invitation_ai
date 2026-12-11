'use client';

import { Pipette, Plus } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Popover } from '@/components/ui/popover';
import { tip } from '@/components/ui/tooltip';
import { useL } from '@/lib/use-l';

/*
 * Colour picking shared by the card editor and the website builder: the same swatches, recent
 * colours, hex box and eyedropper everywhere. No editor store here; the card editor passes
 * onBegin / onEnd so a drag on the native picker is one undo step.
 */

const PRESETS = ['#FFFFFF', '#FBF5EA', '#F4D58D', '#E9B949', '#C9973F', '#A8741A', '#F2A900', '#E8730C', '#B5121B', '#8A0D14', '#5B0F1B', '#D6336C', '#B8466E', '#6A4C93', '#1E2250', '#0E1F4D', '#1971C2', '#0B4F4A', '#2E7D4F', '#4E6B4F', '#3B2A1A', '#2B1A12', '#121212', '#000000'];

// ---- recently used colours (shared by every picker, kept for the browser session)
const RECENT_KEY = 'cardai-recent-colors';
const recentListeners = new Set<() => void>();
let recent: string[] | null = null;
function getRecent(): string[] {
  if (recent) return recent;
  try {
    recent = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[];
  } catch {
    recent = [];
  }
  return recent;
}
function pushRecent(c: string) {
  const up = c.toUpperCase();
  recent = [up, ...getRecent().filter((x) => x !== up)].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch {
    /* storage blocked */
  }
  recentListeners.forEach((l) => l());
}
const EMPTY: string[] = [];
function useRecent() {
  return useSyncExternalStore(
    (l) => {
      recentListeners.add(l);
      return () => recentListeners.delete(l);
    },
    getRecent,
    () => EMPTY,
  );
}

const HEX = /^#?[0-9a-fA-F]{6}$/;

/** Swatches (design colours, recents, presets) + hex input + native picker + eyedropper. */
export function ColorPicker({
  value,
  onChange,
  docColors = [],
  onBegin,
  onEnd,
}: {
  value: string;
  onChange: (c: string) => void;
  docColors?: string[];
  /** A native-picker drag starts / ends (the card editor groups it into one undo step). */
  onBegin?: () => void;
  onEnd?: () => void;
}) {
  const L = useL();
  const ref = useRef<HTMLInputElement>(null);
  const rec = useRecent();
  const [hex, setHex] = useState(value.toUpperCase());
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setHex(value.toUpperCase());
  }
  const pick = (c: string) => {
    onChange(c.toUpperCase());
    pushRecent(c);
  };
  const uniq = [...new Set(docColors.map((c) => c.toUpperCase()))].filter((c) => !PRESETS.includes(c)).slice(0, 10);
  const hasDropper = typeof window !== 'undefined' && 'EyeDropper' in window;
  const sw = (c: string) => (
    <button
      key={c}
      type="button"
      onClick={() => pick(c)}
      {...tip(c)}
      aria-pressed={value.toUpperCase() === c.toUpperCase()}
      className="size-7 rounded-full border border-black/10 touch:size-9 transition-transform duration-100 hover:scale-110 aria-pressed:scale-110 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-surface dark:border-white/15"
      style={{ background: c }}
    />
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => ref.current?.click()} {...tip(L('Custom colour'))} className="relative size-9 shrink-0 overflow-hidden rounded-lg border border-ink/10 touch:size-11" style={{ background: value }}>
          <input
            ref={ref}
            type="color"
            value={value}
            onFocus={() => onBegin?.()}
            onBlur={() => {
              onEnd?.();
              pushRecent(value);
            }}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 cursor-pointer opacity-0"
            tabIndex={-1}
          />
        </button>
        <label className="flex h-9 flex-1 items-center gap-1 rounded-lg border border-ink/10 bg-ink/[0.02] px-2.5 focus-within:border-primary touch:h-11">
          <span className="text-sm text-ink-soft">#</span>
          <input
            value={hex.replace('#', '')}
            maxLength={7}
            onChange={(e) => {
              const v = e.target.value.trim();
              setHex(v);
              if (HEX.test(v)) pick(v.startsWith('#') ? v : `#${v}`);
            }}
            spellCheck={false}
            className="w-full min-w-0 bg-transparent font-mono text-sm uppercase outline-none touch:h-full touch:text-base"
            aria-label={L('Hex colour')}
          />
        </label>
        {hasDropper && (
          <button
            type="button"
            {...tip(L('Pick a colour from screen'))}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-ink/10 bg-ink/[0.02] hover:border-ink/40 touch:size-11"
            onClick={async () => {
              try {
                const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open();
                pick(r.sRGBHex);
              } catch {
                /* cancelled */
              }
            }}
          >
            <Pipette className="size-4" />
          </button>
        )}
      </div>
      {uniq.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-soft">{L('In this design')}</p>
          <div className="flex flex-wrap gap-1.5 touch:gap-2.5">{uniq.map(sw)}</div>
        </div>
      )}
      {rec.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-soft">{L('Recent')}</p>
          <div className="flex flex-wrap gap-1.5 touch:gap-2.5">{rec.map(sw)}</div>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 touch:gap-2.5">
        {PRESETS.map(sw)}
        <button type="button" onClick={() => ref.current?.click()} {...tip(L('More colours'))} className="grid size-7 place-items-center rounded-full border border-dashed touch:size-9 border-ink/30 text-ink-soft hover:border-ink/60">
          <Plus className="size-3.5" />
        </button>
      </div>
    </div>
  );
}


/**
 * A round swatch with a label that opens the full picker in a popover (a sheet on phones):
 * for panels where a whole picker inline would be too much (website colours, dress-code colours).
 */
export function ColorButton({
  value,
  onChange,
  label,
  docColors,
  showLabel = true,
}: {
  value: string;
  onChange: (c: string) => void;
  label: string;
  docColors?: string[];
  showLabel?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={showLabel ? undefined : label}
        className="inline-flex items-center gap-2 rounded-full text-sm font-medium outline-offset-4"
      >
        <span className="size-10 shrink-0 rounded-full border border-ink/10" style={{ background: value }} aria-hidden />
        {showLabel && label}
      </button>
      <Popover anchor={ref} open={open} onClose={() => setOpen(false)} label={label} width={296} className="p-3">
        <ColorPicker value={value} onChange={onChange} docColors={docColors} />
      </Popover>
    </>
  );
}
