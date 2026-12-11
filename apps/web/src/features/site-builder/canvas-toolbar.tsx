'use client';

import {
  SITE_EDIT_FILTER_CSS,
  SITE_EDIT_FILTER_LABEL,
  SITE_EDIT_FILTERS,
  SITE_EDIT_FONTS,
  SITE_EDIT_SHAPE_LABEL,
  SITE_EDIT_SHAPES,
  type SiteDoc,
  type SiteEdit,
  type SiteEditOverlay,
} from '@cardai/shared';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  BringToFront,
  Bold,
  Crop,
  Crosshair,
  Eye,
  EyeOff,
  Frame,
  FlipHorizontal2,
  ImageUp,
  Italic,
  Layers,
  Minus,
  Moon,
  Move,
  Palette,
  PencilLine,
  Plus,
  RotateCcw,
  RotateCw,
  SendToBack,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  Undo2,
  Wand2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { CanvasSelection, PhotoMode } from './protocol';
import { editCount, hasOwnText, patchEdit, resetEdit, resetLayout, writeText } from './edit-map';

type SetDoc = (fn: (d: SiteDoc) => void) => void;
type Palette3 = { primary: string; accent: string; background: string };

/** Ready-made colour sets for the whole page (primary, accent, background). */
export const THEME_PRESETS = [
  { name: 'Royal maroon', primary: '#7A1F2B', accent: '#C9A227', background: '#FFF8EE' },
  { name: 'Emerald gold', primary: '#0F5A47', accent: '#D4AF37', background: '#F6F1E7' },
  { name: 'Midnight', primary: '#1E2250', accent: '#E3B04B', background: '#F7F3EA' },
  { name: 'Rani pink', primary: '#B0124F', accent: '#F2A900', background: '#FFF5F8' },
  { name: 'Marigold', primary: '#B4400B', accent: '#F59E0B', background: '#FFFBEB' },
  { name: 'Peacock', primary: '#0E5E6F', accent: '#3FA796', background: '#F2FBF9' },
  { name: 'Blush', primary: '#A8455A', accent: '#E9B8A7', background: '#FFF6F3' },
  { name: 'Lavender', primary: '#5B4B8A', accent: '#C8A2C8', background: '#F8F5FC' },
  { name: 'Sage', primary: '#4F6F52', accent: '#C9B26B', background: '#F5F3EA' },
  { name: 'Ink', primary: '#1A1A1A', accent: '#9A8C73', background: '#FFFFFF' },
] as const;

const btn =
  'inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm text-ink hover:bg-ink/[0.06] aria-pressed:bg-ink aria-pressed:text-surface aria-expanded:bg-ink/[0.08] disabled:pointer-events-none disabled:opacity-40';
const sep = <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-ink/10" />;
const selectCls = 'h-9 max-w-36 shrink-0 rounded-lg border border-ink/15 bg-surface px-2 text-sm text-ink sm:max-w-44';
const chipCls = 'flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-ink/10 px-2.5 text-xs font-medium text-ink hover:border-ink/30 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface';

function Tip({ label, children, wide, ...rest }: { label: string; children: ReactNode; /** Show the label beside the icon on wider screens. */ wide?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={btn} aria-label={label} title={label} {...rest}>
      {children}
      {wide && <span className="max-md:hidden">{label}</span>}
    </button>
  );
}

function Swatch({ color, label, active, onClick }: { color: string; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className="hit relative size-7 shrink-0 rounded-full border border-ink/15 outline-offset-2 aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-ink"
      style={{ background: color }}
    />
  );
}

function ColorInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label title={label} className="hit relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-ink/30 hover:border-ink/60">
      <Palette className="size-3.5 text-ink-soft" aria-hidden />
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 cursor-pointer opacity-0" />
    </label>
  );
}

function Slider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-xs text-ink-soft">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="w-24 accent-[#7B61FF] sm:w-28" />
      <span className="w-9 tabular-nums text-ink">{format(value)}</span>
    </label>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Colour row: design colour, theme colours, dark, white and a picker. */
function Colors({ value, onChange, palette, none = 'Design colour' }: { value: string | undefined; onChange: (v: string | undefined) => void; palette: Palette3; none?: string }) {
  const colors = [
    { c: palette.primary, l: 'Theme colour' },
    { c: palette.accent, l: 'Accent colour' },
    { c: '#1F1A17', l: 'Dark' },
    { c: '#FFFFFF', l: 'White' },
  ];
  return (
    <div className="flex shrink-0 items-center gap-1.5 px-1 touch:gap-4" role="group" aria-label="Colour">
      <Swatch color="conic-gradient(#ccc 25%, #fff 0 50%, #ccc 0 75%, #fff 0)" label={none} active={!value} onClick={() => onChange(undefined)} />
      {colors.map(({ c, l }) => (
        <Swatch key={l} color={c} label={l} active={value?.toLowerCase() === c.toLowerCase()} onClick={() => onChange(c)} />
      ))}
      <ColorInput value={value ?? palette.primary} onChange={onChange} label="Pick any colour" />
    </div>
  );
}

type Panel = 'adjust' | 'looks' | 'overlay' | 'frame' | 'more' | 'themes' | null;

export function CanvasToolbar({
  doc,
  setDoc,
  sel,
  palette,
  names,
  photoMode,
  setPhotoMode,
  onType,
  onReplace,
  onEditSection,
  onClose,
}: {
  doc: SiteDoc;
  setDoc: SetDoc;
  sel: CanvasSelection | null;
  palette: Palette3;
  names: string[];
  photoMode: PhotoMode;
  setPhotoMode: (m: PhotoMode) => void;
  onType: () => void;
  onReplace: () => void;
  onEditSection: () => void;
  onClose: () => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  // A new selection starts with the extra row closed (except the photo tools the host had open).
  const kind = sel?.kind ?? 'page';
  useEffect(() => setPanel((p) => (kind === 'photo' && p && p !== 'more' && p !== 'themes' ? p : null)), [kind, sel?.key]);
  const toggle = (p: Exclude<Panel, null>) => setPanel((cur) => (cur === p ? null : p));

  if (!sel) return <PageTools doc={doc} setDoc={setDoc} palette={palette} panel={panel} toggle={toggle} />;
  const e: SiteEdit = doc.edits?.[sel.key] ?? {};
  const set = (patch: Partial<SiteEdit>) => setDoc((d) => patchEdit(d, sel.key, patch));
  const kitCrop = sel.key.startsWith('_kp.') ? doc.custom?.photos?.[sel.key.slice(4)] : undefined;
  const changed = Object.keys(e).some((k) => k !== 'text' && k !== 'asset') || Boolean(kitCrop && (kitCrop.fx !== 50 || kitCrop.fy !== 50 || kitCrop.zoom !== 1));
  const common = (
    <>
      {sep}
      <Tip label="Bring forward" onClick={() => set({ z: Math.min(30, (e.z ?? 0) + 1) })}>
        <BringToFront className="size-4" />
      </Tip>
      <Tip label="Send backward" disabled={(e.z ?? 0) <= -5} onClick={() => set({ z: Math.max(-5, (e.z ?? 0) - 1) })}>
        <SendToBack className="size-4" />
      </Tip>
      <Tip label={e.hidden ? 'Show on the page' : 'Hide from the page'} aria-pressed={e.hidden === true} onClick={() => set({ hidden: e.hidden ? undefined : true })}>
        {e.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </Tip>
      <Tip label="Reset" wide disabled={!changed} onClick={() => setDoc((d) => resetEdit(d, sel.key))}>
        <RotateCcw className="size-4" />
      </Tip>
      <Tip label="Section settings" onClick={onEditSection}>
        <Settings2 className="size-4" />
      </Tip>
    </>
  );

  if (sel.kind === 'photo') {
    const zoom = kitCrop?.zoom ?? e.zoom ?? 1;
    const cropped = Boolean(e.cT || e.cR || e.cB || e.cL);
    const MODES: Array<{ id: PhotoMode; label: string; icon: LucideIcon; hint: string }> = [
      { id: 'move', label: 'Move', icon: Move, hint: 'Move and resize the photo on the page' },
      { id: 'adjust', label: 'Fit', icon: Crosshair, hint: 'Slide and zoom the image inside its frame' },
      { id: 'crop', label: 'Crop', icon: Crop, hint: 'Cut the edges of the photo' },
    ];
    return (
      <Shell
        label="Photo"
        onClose={onClose}
        sub={
          panel === 'adjust' ? (
            <>
              <Slider label="Brightness" min={0.3} max={2} step={0.05} value={e.br ?? 1} onChange={(v) => set({ br: v })} format={pct} />
              <Slider label="Contrast" min={0.3} max={2} step={0.05} value={e.ct ?? 1} onChange={(v) => set({ ct: v })} format={pct} />
              <Slider label="Saturation" min={0} max={2.5} step={0.05} value={e.sa ?? 1} onChange={(v) => set({ sa: v })} format={pct} />
              <Slider label="Blur" min={0} max={12} step={0.5} value={e.bl ?? 0} onChange={(v) => set({ bl: v })} format={(v) => `${v}px`} />
              <Tip label="Reset adjustments" wide onClick={() => set({ br: undefined, ct: undefined, sa: undefined, bl: undefined })}>
                <RotateCcw className="size-4" />
              </Tip>
            </>
          ) : panel === 'looks' ? (
            <>
              {SITE_EDIT_FILTERS.map((f) => (
                <button key={f} type="button" onClick={() => set({ filter: f })} aria-pressed={(e.filter ?? 'none') === f} className={chipCls}>
                  <span aria-hidden className="size-4 rounded-full bg-[linear-gradient(135deg,#f4b183,#7aa6c2_55%,#3d5a40)]" style={{ filter: SITE_EDIT_FILTER_CSS[f] || undefined }} />
                  {SITE_EDIT_FILTER_LABEL[f]}
                </button>
              ))}
            </>
          ) : panel === 'overlay' ? (
            <>
              {(['none', 'solid', 'fade', 'vignette'] as const).map((k) => {
                const on = k === 'none' ? !e.ova : Boolean(e.ova) && (e.ovk ?? 'solid') === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    className={chipCls}
                    onClick={() => (k === 'none' ? set({ ov: undefined, ova: undefined, ovk: undefined }) : set({ ovk: k as SiteEditOverlay, ova: e.ova || 0.35, ov: e.ov ?? '#000000' }))}
                  >
                    {k === 'none' ? 'No overlay' : k === 'solid' ? 'Tint' : k === 'fade' ? 'Fade up' : 'Vignette'}
                  </button>
                );
              })}
              {sep}
              <Colors value={e.ov} palette={palette} none="Black" onChange={(v) => set({ ov: v ?? '#000000', ova: e.ova || 0.35 })} />
              <Slider label="Strength" min={0} max={0.9} step={0.05} value={e.ova ?? 0} onChange={(v) => set({ ova: v, ov: e.ov ?? '#000000' })} format={pct} />
            </>
          ) : panel === 'frame' ? (
            <>
              {SITE_EDIT_SHAPES.map((s) => (
                <button key={s} type="button" aria-pressed={(e.shape ?? 'design') === s} onClick={() => set({ shape: s })} className={chipCls}>
                  {SITE_EDIT_SHAPE_LABEL[s]}
                </button>
              ))}
              {sep}
              <Slider label="Border" min={0} max={16} step={1} value={e.bw ?? 0} onChange={(v) => set({ bw: v })} format={(v) => `${v}px`} />
              <Colors value={e.bc} palette={palette} none="White" onChange={(v) => set({ bc: v, bw: e.bw || 4 })} />
              {sep}
              <Tip label="Drop shadow" wide aria-pressed={e.shadow === true} onClick={() => set({ shadow: e.shadow ? undefined : true })}>
                <Sparkles className="size-4" />
              </Tip>
              <Slider label="Opacity" min={0.1} max={1} step={0.05} value={e.o ?? 1} onChange={(v) => set({ o: v })} format={pct} />
            </>
          ) : null
        }
      >
        <div className="flex shrink-0 items-center rounded-lg bg-ink/[0.05] p-0.5" role="radiogroup" aria-label="What dragging does">
          {MODES.map(({ id, label, icon: Icon, hint }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={photoMode === id}
              title={hint}
              onClick={() => setPhotoMode(id)}
              className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-ink-soft aria-checked:bg-surface aria-checked:text-ink aria-checked:shadow-[0_0_0_1px_rgb(0_0_0/0.08)]"
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
            </button>
          ))}
        </div>
        {photoMode === 'crop' ? (
          <Tip label="Remove crop" wide disabled={!cropped} onClick={() => set({ cT: undefined, cR: undefined, cB: undefined, cL: undefined })}>
            <RotateCcw className="size-4" />
          </Tip>
        ) : (
          <Slider label="Zoom" min={1} max={4} step={0.05} value={zoom} onChange={(v) => set({ zoom: v })} format={pct} />
        )}
        {sep}
        <Tip label="Replace photo" wide onClick={onReplace}>
          <ImageUp className="size-4" />
        </Tip>
        <Tip label="Adjust" wide aria-expanded={panel === 'adjust'} onClick={() => toggle('adjust')}>
          <SlidersHorizontal className="size-4" />
        </Tip>
        <Tip label="Looks" wide aria-expanded={panel === 'looks'} onClick={() => toggle('looks')}>
          <Wand2 className="size-4" />
        </Tip>
        {/* A design's bare photo (no frame of its own) can't take a colour overlay. */}
        <Tip label="Overlay" wide disabled={!sel.framed} aria-expanded={panel === 'overlay'} onClick={() => toggle('overlay')}>
          <Layers className="size-4" />
        </Tip>
        <Tip label="Frame" wide aria-expanded={panel === 'frame'} onClick={() => toggle('frame')}>
          <Frame className="size-4" />
        </Tip>
        {sep}
        <Tip label="Flip" aria-pressed={e.flip === true} onClick={() => set({ flip: e.flip ? undefined : true })}>
          <FlipHorizontal2 className="size-4" />
        </Tip>
        <Tip label="Rotate 90°" onClick={() => set({ r: ((((e.r ?? 0) + 90 + 180) % 360) + 360) % 360 - 180 })}>
          <RotateCw className="size-4" />
        </Tip>
        {common}
      </Shell>
    );
  }

  const s = e.s ?? 1;
  return (
    <Shell
      label="Text"
      onClose={onClose}
      sub={
        panel === 'more' ? (
          <>
            <Slider label="Opacity" min={0.1} max={1} step={0.05} value={e.o ?? 1} onChange={(v) => set({ o: v })} format={pct} />
            <Slider label="Rotate" min={-180} max={180} step={1} value={e.r ?? 0} onChange={(v) => set({ r: v })} format={(v) => `${v}°`} />
            <Tip label="Glow behind the text" wide aria-pressed={e.shadow === true} onClick={() => set({ shadow: e.shadow ? undefined : true })}>
              <Sparkles className="size-4" />
            </Tip>
          </>
        ) : null
      }
    >
      <Tip label="Edit text" wide onClick={onType}>
        <PencilLine className="size-4" />
      </Tip>
      {hasOwnText(doc, sel.key) && (
        <Tip label="Use the invitation's own words again" onClick={() => setDoc((d) => writeText(d, sel.key, '', names))}>
          <Undo2 className="size-4" />
        </Tip>
      )}
      {sep}
      <select className={selectCls} value={e.font ?? ''} onChange={(ev) => set({ font: ev.target.value || undefined })} aria-label="Font">
        <option value="">Design font</option>
        {SITE_EDIT_FONTS.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <Colors value={e.color} palette={palette} onChange={(v) => set({ color: v })} />
      {sep}
      <Tip label="Smaller" onClick={() => set({ s: Math.max(0.2, Math.round((s - 0.1) * 100) / 100) })}>
        <Minus className="size-4" />
      </Tip>
      <span className="w-11 shrink-0 text-center text-sm tabular-nums" aria-label="Size">
        {Math.round(s * 100)}%
      </span>
      <Tip label="Bigger" onClick={() => set({ s: Math.min(4, Math.round((s + 0.1) * 100) / 100) })}>
        <Plus className="size-4" />
      </Tip>
      {sep}
      <Tip label="Bold" aria-pressed={e.bold === true} onClick={() => set({ bold: e.bold ? undefined : true })}>
        <Bold className="size-4" />
      </Tip>
      <Tip label="Italic" aria-pressed={e.italic === true} onClick={() => set({ italic: e.italic ? undefined : true })}>
        <Italic className="size-4" />
      </Tip>
      {(['left', 'center', 'right'] as const).map((a) => {
        const Icon = a === 'left' ? AlignLeft : a === 'right' ? AlignRight : AlignCenter;
        return (
          <Tip key={a} label={`Align ${a}`} aria-pressed={e.align === a} onClick={() => set({ align: e.align === a ? undefined : a })}>
            <Icon className="size-4" />
          </Tip>
        );
      })}
      <Tip label="More" wide aria-expanded={panel === 'more'} onClick={() => toggle('more')}>
        <SlidersHorizontal className="size-4" />
      </Tip>
      {common}
    </Shell>
  );
}

/**
 * Toolbar frame: the main row, plus an optional row of extra tools. At the bottom of a phone
 * screen the extra row opens above the main one (closer to the page it changes).
 */
function Shell({ label, onClose, sub, children }: { label: string; onClose?: () => void; sub?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse lg:flex-col">
      <div className="flex min-h-[52px] items-center gap-1 overflow-x-auto overscroll-x-contain px-2 py-1.5 [scrollbar-width:thin]" role="toolbar" aria-label={`${label} tools`}>
        <span className="mr-1 shrink-0 rounded-md bg-[#7B61FF]/10 px-2 py-1 text-xs font-semibold text-[#5a40e0] max-sm:hidden">{label}</span>
        {children}
        {onClose && (
          <>
            <span className="min-w-2 flex-1" />
            <Tip label="Done (Esc)" onClick={onClose}>
              <X className="size-4" />
            </Tip>
          </>
        )}
      </div>
      {sub && (
        <div className="flex min-h-[52px] items-center gap-2 overflow-x-auto overscroll-x-contain border-ink/10 bg-ink/[0.02] px-3 py-1.5 max-lg:border-b lg:border-t [scrollbar-width:thin]" role="group" aria-label={`More ${label.toLowerCase()} tools`}>
          {sub}
        </div>
      )}
    </div>
  );
}

/** Nothing selected: page-wide theme, fonts and motion. */
function PageTools({ doc, setDoc, palette, panel, toggle }: { doc: SiteDoc; setDoc: SetDoc; palette: Palette3; panel: Panel; toggle: (p: 'themes') => void }) {
  const look = doc.look;
  const preset = THEME_PRESETS.find((p) => p.primary === look.primary && p.accent === look.accent && p.background === look.background);
  const moved = editCount(doc);
  return (
    <Shell
      label="Page"
      sub={
        panel === 'themes' ? (
          <>
            <button
              type="button"
              onClick={() => setDoc((d) => Object.assign(d.look, { primary: undefined, accent: undefined, background: undefined }))}
              aria-pressed={!look.primary && !look.accent && !look.background}
              className="flex shrink-0 flex-col items-center gap-1 rounded-lg p-1.5 text-xs hover:bg-ink/[0.05] aria-pressed:bg-ink/[0.08]"
            >
              <span className="flex h-7 w-12 overflow-hidden rounded-md border border-ink/10">
                {[palette.primary, palette.accent, palette.background].map((c, i) => (
                  <span key={i} className="flex-1" style={{ background: c }} />
                ))}
              </span>
              Design
            </button>
            {THEME_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setDoc((d) => Object.assign(d.look, { primary: p.primary, accent: p.accent, background: p.background }))}
                aria-pressed={preset?.name === p.name}
                className="flex shrink-0 flex-col items-center gap-1 rounded-lg p-1.5 text-xs hover:bg-ink/[0.05] aria-pressed:bg-ink/[0.08]"
              >
                <span className="flex h-7 w-12 overflow-hidden rounded-md border border-ink/10">
                  <span className="flex-[2]" style={{ background: p.primary }} />
                  <span className="flex-1" style={{ background: p.accent }} />
                  <span className="flex-1" style={{ background: p.background }} />
                </span>
                {p.name}
              </button>
            ))}
          </>
        ) : null
      }
    >
      <button type="button" onClick={() => toggle('themes')} aria-expanded={panel === 'themes'} className={btn}>
        <span className="flex -space-x-1.5" aria-hidden>
          {[look.primary ?? palette.primary, look.accent ?? palette.accent, look.background ?? palette.background].map((c, i) => (
            <span key={i} className="size-5 rounded-full border-2 border-surface" style={{ background: c }} />
          ))}
        </span>
        {preset?.name ?? (look.primary || look.accent || look.background ? 'Custom colours' : 'Colour themes')}
      </button>
      <div className="flex shrink-0 items-center gap-1.5 px-1 touch:gap-4">
        <ColorInput value={look.primary ?? palette.primary} onChange={(v) => setDoc((d) => void (d.look.primary = v))} label="Main colour" />
        <ColorInput value={look.accent ?? palette.accent} onChange={(v) => setDoc((d) => void (d.look.accent = v))} label="Accent colour" />
        <ColorInput value={look.background ?? palette.background} onChange={(v) => setDoc((d) => void (d.look.background = v))} label="Background colour" />
      </div>
      <Tip label={look.dark ? 'Light page' : 'Dark page'} aria-pressed={look.dark} onClick={() => setDoc((d) => void (d.look.dark = !d.look.dark))}>
        {look.dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </Tip>
      {sep}
      <Type className="size-4 shrink-0 text-ink-soft" aria-hidden />
      <select
        className={selectCls}
        aria-label="Heading font"
        value={doc.custom?.fonts?.display ?? ''}
        onChange={(e) =>
          setDoc((d) => {
            d.custom ??= { text: {}, photos: {}, fonts: {} };
            d.custom.fonts.display = e.target.value || undefined;
          })
        }
      >
        <option value="">Heading font: design</option>
        {SITE_EDIT_FONTS.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <select className={selectCls} aria-label="Motion" value={doc.motion.level} onChange={(e) => setDoc((d) => void (d.motion.level = e.target.value as SiteDoc['motion']['level']))}>
        <option value="full">Motion: full</option>
        <option value="subtle">Motion: subtle</option>
        <option value="off">Motion: off</option>
      </select>
      {moved > 0 && (
        <>
          {sep}
          <Tip
            label={`Reset layout (${moved})`}
            wide
            onClick={() => {
              if (window.confirm(`Reset ${moved} changed element${moved === 1 ? '' : 's'} to the design? Your words and photos stay.`)) setDoc(resetLayout);
            }}
          >
            <RotateCcw className="size-4" />
          </Tip>
        </>
      )}
      <span className="ml-auto hidden shrink-0 pl-3 text-xs text-ink-soft 2xl:block">Tip: click any text or photo on the page to edit it</span>
    </Shell>
  );
}
