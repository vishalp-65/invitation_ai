'use client';

import { clsx } from 'clsx';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

/**
 * Small hand-rolled SVG charts. One measure per chart (never two y-axes), a single hue that
 * follows the theme (`--color-primary`), recessive grid, hover and keyboard tooltips. Text is drawn
 * at real pixel size (12px) whatever the width of the card. Figures, bars and rings: `./stats`.
 */

const H = 220;
const PAD = { r: 22, t: 12, b: 28 };

/** 1, 2 or 5 times a power of ten: the round steps people read an axis in. */
function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function axisTicks(values: number[]) {
  const top = Math.max(...values, 0);
  if (top <= 0) return [0, 1];
  const raw = niceStep(top / 4);
  // Nobody signs up by halves: whole-number data gets whole-number ticks.
  const step = values.every(Number.isInteger) ? Math.max(1, raw) : raw;
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, i) => i * step);
}

function dayLabel(d: string) {
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function TrendChart({
  data,
  format = (v) => String(v),
  label,
  ariaLabel,
  kind = 'area',
  formatDay = dayLabel,
}: {
  data: Array<{ day: string; value: number }>;
  format?: (v: number) => string;
  label: string;
  /** Full spoken name in the reader's language (the default sentence is English). */
  ariaLabel?: string;
  kind?: 'area' | 'bar';
  /** Axis and tooltip text for a point, e.g. the month for monthly data. */
  formatDay?: (day: string) => string;
}) {
  const gid = useId();
  const box = useRef<HTMLElement>(null);
  const [W, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ticks = axisTicks(data.map((d) => d.value));
  const max = ticks.at(-1)!;
  const left = Math.max(...ticks.map((t) => format(t).length)) * 7 + 12;
  const iw = W - left - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const slot = iw / Math.max(1, data.length);
  const step = data.length > 1 ? iw / (data.length - 1) : iw;
  const x = (i: number) => (kind === 'bar' ? left + slot * (i + 0.5) : left + (data.length > 1 ? i * step : iw / 2));
  const y = (v: number) => PAD.t + ih - (v / max) * ih;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const area = `${line}L${x(data.length - 1)},${PAD.t + ih}L${x(0)},${PAD.t + ih}Z`;
  // Labels count back from the newest point, so the last one always shows and none collide.
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 72))));
  const barW = Math.max(1, Math.min(24, slot - 2));
  const r = Math.min(4, barW / 2);

  if (!data.length) return <ChartEmpty>No data yet</ChartEmpty>;

  const clamp = (i: number) => Math.max(0, Math.min(data.length - 1, i));
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setHover(clamp(kind === 'bar' ? Math.floor((px - left) / slot) : Math.round((px - left) / step)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setHover((i) => clamp((i ?? data.length) + (e.key === 'ArrowLeft' ? -1 : 1)));
  };

  // The range can shrink under the pointer, so the hovered index may no longer exist.
  const h = hover !== null ? data[hover] : undefined;
  const peak = data.reduce((a, b) => (b.value > a.value ? b : a));

  return (
    <figure ref={box} className="relative m-0 min-w-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        height={H}
        className="block w-full touch-pan-y select-none overflow-visible rounded-[2px]"
        role="img"
        tabIndex={0}
        aria-label={ariaLabel ? `${ariaLabel}. ${formatDay(peak.day)}: ${format(peak.value)}` : `${label}, ${formatDay(data[0]!.day)} to ${formatDay(data.at(-1)!.day)}. Highest: ${format(peak.value)} on ${formatDay(peak.day)}. Use the arrow keys to read each point.`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-ink)" strokeOpacity={t ? 0.08 : 0.2} />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-soft text-xs tabular-nums">
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          (data.length - 1 - i) % labelEvery === 0 ? (
            <text key={d.day} x={x(i)} y={H - 6} textAnchor="middle" className="fill-ink-soft text-xs">
              {formatDay(d.day)}
            </text>
          ) : null,
        )}
        {kind === 'area' ? (
          <>
            <path d={area} fill={`url(#${gid})`} />
            <path d={line} fill="none" stroke="var(--color-primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {data.length === 1 && <circle cx={x(0)} cy={y(data[0]!.value)} r={4} fill="var(--color-primary)" />}
          </>
        ) : (
          data.map((d, i) => {
            const top = y(d.value);
            const base = PAD.t + ih;
            const hh = base - top;
            if (hh <= 0) return null;
            const c = Math.min(r, hh);
            const x0 = x(i) - barW / 2;
            return (
              <path
                key={d.day}
                d={`M${x0},${base}V${top + c}Q${x0},${top} ${x0 + c},${top}H${x0 + barW - c}Q${x0 + barW},${top} ${x0 + barW},${top + c}V${base}Z`}
                fill="var(--color-primary)"
                opacity={h && hover !== i ? 0.4 : 1}
                className="transition-opacity duration-150"
              />
            );
          })
        )}
        {h && hover !== null && kind === 'area' && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--color-ink)" strokeOpacity={0.3} />
            <circle cx={x(hover)} cy={y(h.value)} r={5} fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {h && hover !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-[4px] border border-ink/15 bg-surface px-3 py-2 text-[0.8125rem]"
          // Slides from left- to right-aligned across the chart, so it never leaves the card.
          style={{ left: x(hover), transform: `translateX(-${Math.round((x(hover) / W) * 100)}%)` }}
        >
          <div className="text-xs text-ink-soft">{formatDay(h.day)}</div>
          <div className="mt-0.5 font-medium tabular-nums">
            {format(h.value)} <span className="font-normal text-ink-soft">{label.toLowerCase()}</span>
          </div>
        </div>
      )}
    </figure>
  );
}

function ChartEmpty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-ink-soft">{children}</p>;
}

/** Ranked horizontal bars with the value at the end. */
export function BarList({ items, format = (v) => String(v), empty = 'No data yet' }: { items: Array<{ label: ReactNode; value: number; hint?: string; key: string }>; format?: (v: number) => string; empty?: string }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  if (!items.length) return <ChartEmpty>{empty}</ChartEmpty>;
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((i) => (
        <li key={i.key} title={i.hint}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{i.label}</span>
            <span className="shrink-0 font-medium tabular-nums">{format(i.value)}</span>
          </div>
          <div className="h-1.5 overflow-clip rounded-full bg-ink/[0.07]" aria-hidden>
            {i.value > 0 && <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(1.5, (i.value / max) * 100)}%` }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Conversion funnel: each step's bar is relative to the first step; drop-off is shown between steps. */
export function Funnel({ steps }: { steps: Array<{ key: string; label: string; count: number }> }) {
  const top = steps[0]?.count || 0;
  if (!steps.length) return <ChartEmpty>No data yet</ChartEmpty>;
  return (
    <ol className="flex flex-col gap-3.5">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1]!.count : s.count;
        const share = top ? (s.count / top) * 100 : 0;
        return (
          <li key={s.key}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{s.label}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-medium">{s.count.toLocaleString('en-IN')}</span>
                {top > 0 && <span className="ml-2 inline-block min-w-12 text-right text-ink-soft">{share.toFixed(1)}%</span>}
              </span>
            </div>
            <div className="h-2.5 overflow-clip rounded-[3px] bg-ink/[0.07]" aria-hidden>
              {s.count > 0 && <div className="h-full rounded-[3px] bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(share, 1))}%` }} />}
            </div>
            {i > 0 && prev > 0 && (
              <p className="mt-1.5 text-xs text-ink-soft">
                {/* Steps can be skipped (e.g. sign up without browsing), so a rate over 100% means nothing. */}
                {s.count <= prev ? `${((s.count / prev) * 100).toFixed(0)}% continued from the step above` : 'Some people skip the step above'}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourLabel = (h: number) => (h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`);
const heat = (share: number) => (share > 0 ? `color-mix(in oklab, var(--color-primary) ${Math.round(12 + share * 88)}%, var(--color-surface))` : 'color-mix(in srgb, var(--color-ink) 5%, transparent)');

/** When visitors come: day of week × hour (IST). One hue, light to dark. */
export function Heatmap({ cells }: { cells: Array<{ dow: number; hour: number; count: number }> }) {
  const grid = useMemo(() => {
    const g = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
    for (const c of cells) g[c.dow - 1]![c.hour] = c.count;
    return g;
  }, [cells]);
  const max = Math.max(1, ...cells.map((c) => c.count));
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[600px] grid-cols-[40px_repeat(24,1fr)] gap-0.5 p-px" onPointerLeave={() => setHover(null)}>
          <span />
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="col-span-3 pb-1 text-xs text-ink-soft">
              {hourLabel(i * 3)}
            </span>
          ))}
          {grid.map((row, d) => (
            <div key={d} className="contents">
              <span className="text-xs leading-5 text-ink-soft">{DAYS[d]}</span>
              {row.map((v, h) => (
                <span
                  key={h}
                  role="img"
                  onPointerEnter={() => setHover({ d, h })}
                  className={clsx('h-5 rounded-[2px]', hover?.d === d && hover.h === h && 'ring-1 ring-ink')}
                  style={{ background: heat(v / max) }}
                  aria-label={`${DAYS[d]} ${hourLabel(h)}: ${v} page views`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[0.8125rem] text-ink-soft">
        <p className="tabular-nums">
          {hover ? (
            <>
              {DAYS[hover.d]}, {hourLabel(hover.h)} to {hourLabel((hover.h + 1) % 24)} IST: <span className="font-medium text-ink">{grid[hover.d]![hover.h]!.toLocaleString('en-IN')} page views</span>
            </>
          ) : (
            'Point at a square to see its number'
          )}
        </p>
        <p className="flex items-center gap-1 text-xs" aria-hidden>
          <span className="mr-1">Quiet</span>
          {[0, 0.25, 0.5, 0.75, 1].map((s) => (
            <span key={s} className="size-3 rounded-[2px]" style={{ background: heat(s) }} />
          ))}
          <span className="ml-1">Busy</span>
        </p>
      </div>
    </div>
  );
}
