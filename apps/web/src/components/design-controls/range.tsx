'use client';

import type { CSSProperties, InputHTMLAttributes } from 'react';

/**
 * The one range slider both editors use (styled by `.range`: filled track up to the thumb).
 * `onBegin` / `onEnd` bracket a drag, so the card editor can record it as one undo step; a touch
 * that turns into a scroll cancels instead of lifting, so every way a drag can end closes it.
 */
export function RangeInput({
  value,
  min,
  max,
  step = 1,
  onChange,
  onBegin,
  onEnd,
  className = '',
  style,
  ...rest
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  onBegin?: () => void;
  onEnd?: () => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'min' | 'max' | 'step' | 'onChange' | 'type'>) {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
  const end = () => onEnd?.();
  return (
    <input
      {...rest}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onPointerDown={() => onBegin?.()}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onBlur={end}
      onKeyUp={end}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`range ${className}`}
      style={{ ...style, '--pct': `${pct}%` } as CSSProperties}
    />
  );
}

/** Compact one-line slider for toolbars: label, track, value. */
export function InlineSlider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-xs text-ink-soft">
      <span>{label}</span>
      <RangeInput min={min} max={max} step={step} value={value} onChange={onChange} aria-label={label} aria-valuetext={format(value)} className="w-24 sm:w-28" />
      <span className="w-9 tabular-nums text-ink">{format(value)}</span>
    </label>
  );
}
