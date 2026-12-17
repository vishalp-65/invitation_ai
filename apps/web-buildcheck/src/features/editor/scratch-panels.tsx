'use client';

import {
  ART_SIZE,
  artSrc,
  BACKGROUND_PRESETS,
  blankDesign,
  DESIGN_SIZE_IDS,
  DESIGN_SIZES,
  DESIGN_W,
  displayText,
  getLanguage,
  isPremiumArtFile,
  SHAPE_PATHS,
  type ArtId,
  type BackgroundPreset,
  type DesignData,
  type DesignElement,
  type DesignSize,
  type PageBackground,
  type ShapeElement,
} from '@cardai/shared';

type ShapeKind = ShapeElement['shape'];
import { clsx } from 'clsx';
import { loadFamily } from '@cardai/templates';
import { ImagePlus } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useL } from '@/lib/use-l';
import { ProMark } from './paid-ui';
import { canvasHeight, newId, useEditor } from './store';

const ratio = (s: DesignSize) => `${DESIGN_W} / ${DESIGN_SIZES[s].h}`;

/** The size picker tiles: a tiny page of the right shape plus its name. */
function SizeTile({ size, active, onPick }: { size: DesignSize; active?: boolean; onPick: () => void }) {
  const L = useL();
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      className="flex flex-col items-center gap-2 rounded-lg border border-ink/10 bg-ink/[0.02] p-2.5 text-xs font-medium transition-colors hover:border-ink/40 aria-pressed:border-primary aria-pressed:tint-primary"
    >
      <span className="flex h-14 items-center">
        <span className="block h-full rounded-[3px] border border-ink/25 bg-surface" style={{ aspectRatio: ratio(size) }} />
      </span>
      {L(DESIGN_SIZES[size].label)}
    </button>
  );
}

/** "Start from scratch": replaces the design with an empty page of the chosen size (undoable). */
/** Swaps the open design for an empty canvas, with Undo in the toast (the old design is one step back). */
export function startBlank(size: DesignSize, L: (s: string) => string) {
  useEditor.getState().replace(blankDesign(size));
  toast.success(L('Blank canvas ready. Add text, photos and stickers from the tools.'), {
    action: { label: L('Undo'), onClick: () => useEditor.getState().undo() },
  });
}

export function BlankStart({ close }: { close: () => void }) {
  const L = useL();
  const start = (size: DesignSize) => {
    startBlank(size, L);
    close();
  };
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-ink/10 p-3">
      <h3 className="text-sm font-semibold">{L('Start from scratch')}</h3>
      <p className="text-xs text-ink-soft">{L('An empty canvas: your own background, text, fonts, photos and stickers.')}</p>
      <div className="grid grid-cols-3 gap-2">
        {DESIGN_SIZE_IDS.map((s) => (
          <SizeTile key={s} size={s} onPick={() => start(s)} />
        ))}
      </div>
    </section>
  );
}

/** Canvas size of the open design (Pages panel). Layers keep their place; check the bottom after shrinking. */
export function CanvasSizePicker() {
  const L = useL();
  const size = useEditor((s) => s.doc?.size ?? 'story');
  return (
    <section className="flex flex-col gap-2">
      <h3 className="kicker">{L('Canvas size')}</h3>
      <div className="grid grid-cols-3 gap-2">
        {DESIGN_SIZE_IDS.map((s) => (
          <SizeTile key={s} size={s} active={size === s} onPick={() => useEditor.getState().setSize(s)} />
        ))}
      </div>
    </section>
  );
}

function presetStyle(bg: PageBackground) {
  const base = bg.gradient === 'radial' && bg.color2 ? `radial-gradient(circle at 50% 35%, ${bg.color}, ${bg.color2})` : bg.gradient === 'linear' && bg.color2 ? `linear-gradient(${bg.angle ?? 180}deg, ${bg.color}, ${bg.color2})` : bg.color;
  return { background: bg.image ? `center / cover no-repeat url(${bg.image}), ${base}` : base };
}

/** Built-in backgrounds (papers, colours, glows). Premium ones carry a PRO mark. */
export function BackgroundPresets({ onPick, current }: { onPick: (bg: Partial<PageBackground>) => void; current: PageBackground }) {
  const L = useL();
  const pick = (p: BackgroundPreset) =>
    // A preset replaces the whole look: clear the previous image, wash and pattern too.
    onPick({ image: null, imageOpacity: undefined, imageBlur: undefined, overlay: undefined, overlayOpacity: undefined, color2: undefined, angle: undefined, ...p.bg });
  const isCurrent = (p: BackgroundPreset) => current.color === p.bg.color && (current.image ?? null) === (p.bg.image ?? null) && current.gradient === p.bg.gradient;
  return (
    <ul className="grid grid-cols-4 gap-1.5">
      {BACKGROUND_PRESETS.map((p) => (
        <li key={p.id} className="relative">
          <button
            type="button"
            onClick={() => pick(p)}
            aria-pressed={isCurrent(p)}
            title={L(p.label)}
            className="block aspect-[3/4] w-full rounded-lg border border-black/10 ring-offset-2 ring-offset-surface transition-transform duration-100 hover:scale-[1.04] aria-pressed:ring-2 aria-pressed:ring-primary"
            style={presetStyle(p.bg)}
          />
          {p.premium && <ProMark className="absolute right-1 top-1" />}
        </li>
      ))}
    </ul>
  );
}

const centre = (w: number, h: number) => ({ x: Math.round((DESIGN_W - w) / 2), y: Math.round(Math.max(0, (canvasHeight(useEditor.getState()) - h) / 2)) });

/** Empty photo frames: a mask shape waiting for a photo (tap it, then "Replace photo"). */
const FRAMES = [
  { mask: 'circle', label: 'Circle', w: 520, h: 520 },
  { mask: 'arch', label: 'Arch', w: 520, h: 700 },
  { mask: 'rounded', label: 'Rounded', w: 560, h: 700 },
  { mask: 'oval', label: 'Oval', w: 480, h: 640 },
  { mask: 'blob', label: 'Painted blob', w: 600, h: 600 },
  { mask: 'soft-arch', label: 'Painted arch', w: 540, h: 720 },
  { mask: 'brush', label: 'Brush stroke', w: 560, h: 750 },
] as const;
const PAINTED = new Set(['blob', 'soft-arch', 'brush']);

const MASK_CSS: Record<string, string> = { circle: '50%', arch: '999px 999px 8px 8px', rounded: '18%', oval: '50% / 42%', blob: '46% 54% 42% 58% / 52% 44% 56% 48%', 'soft-arch': '999px 999px 14px 14px', brush: '12% 22% 16% 26%' };

export function FramesGrid({ pickImage, close }: { pickImage: (o?: { pool?: boolean }) => Promise<string | null>; close: () => void }) {
  const L = useL();
  const add = async (f: (typeof FRAMES)[number], withPhoto: boolean) => {
    const src = withPhoto ? await pickImage() : null;
    if (withPhoto && !src) return;
    useEditor.getState().add({
      id: newId('i'),
      type: 'image',
      src,
      ...centre(f.w, f.h),
      w: f.w,
      h: f.h,
      rot: 0,
      opacity: 1,
      mask: f.mask,
      borderW: 0,
      ...(src ? {} : { empty: { bg: '#EFE6D6', ink: '#8A7458', font: 'Cormorant Garamond' } }),
    } as DesignElement);
    close();
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-ink-soft">{L('Drop a frame, then tap it and choose a photo. Or add one with a photo straight away.')}</p>
      <ul className="grid grid-cols-3 gap-2.5">
        {FRAMES.map((f) => (
          <li key={f.mask} className="relative flex flex-col gap-1">
            <button type="button" onClick={() => void add(f, false)} className="flex aspect-square w-full items-center justify-center rounded-lg border border-ink/10 bg-ink/[0.02] hover:border-ink/40" aria-label={L('Add {name} frame', { name: L(f.label) })}>
              <span className="block w-1/2 bg-[#D9C7A7]" style={{ aspectRatio: `${f.w} / ${f.h}`, borderRadius: MASK_CSS[f.mask] }} />
            </button>
            <button type="button" onClick={() => void add(f, true)} className="flex items-center justify-center gap-1 text-[0.7rem] font-medium text-ink-soft hover:text-ink touch:min-h-9">
              <ImagePlus className="size-3" /> {L(f.label)}
            </button>
            {PAINTED.has(f.mask) && <ProMark className="absolute right-1 top-1" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Painted watercolour pieces (flowers, garlands, arches) from the art library, as image layers. */
const PAINTED_ART: ArtId[] = ['pressed-sprig', 'leaf-corner', 'peach-sprig', 'wash-circle', 'brush-blue', 'brush-yellow', 'lotus-bud', 'rose-arch', 'rose-cluster', 'pressed-wreath', 'blush-corner', 'peony-corner', 'autumn-crown', 'daisies', 'marigold-toran', 'marigold-side', 'lotus-pond', 'jharokha-arch', 'fairy-lights'];

export function PaintedArtGrid({ close }: { close: () => void }) {
  const L = useL();
  const add = (id: ArtId) => {
    const [pw, ph] = ART_SIZE[id];
    const w = pw >= ph ? 900 : 560;
    const h = Math.round((w * ph) / pw);
    useEditor.getState().add({ id: newId('i'), type: 'image', src: artSrc(id), ...centre(w, h), w, h, rot: 0, opacity: 1, mask: 'rect', borderW: 0 } as DesignElement);
    close();
  };
  return (
    <ul className="grid grid-cols-3 gap-2.5">
      {PAINTED_ART.map((id) => (
        <li key={id} className="relative">
          <button type="button" onClick={() => add(id)} title={L(id.replace(/-/g, ' '))} className="flex aspect-square w-full items-center justify-center rounded-lg border border-ink/10 bg-ink/[0.02] p-1.5 hover:border-ink/40">
            {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
            <img src={artSrc(id)} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
          </button>
          {isPremiumArtFile(artSrc(id)) && <ProMark className="absolute right-1 top-1" />}
        </li>
      ))}
    </ul>
  );
}

/** The new outline shapes (triangle, diamond, star, heart, arch). */
export function PathShapes({ add }: { add: (shape: ShapeKind, o?: Record<string, unknown>) => void }) {
  const L = useL();
  const list = [
    ['triangle', 'Triangle'],
    ['diamond', 'Diamond'],
    ['star', 'Star'],
    ['heart', 'Heart'],
    ['arch', 'Arch'],
  ] as const;
  return (
    <>
      {list.map(([shape, label]) => (
        <button
          key={shape}
          type="button"
          onClick={() => add(shape, { w: 460, h: shape === 'arch' ? 620 : 460 })}
          className={clsx('flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-ink/10 bg-ink/[0.02] text-xs font-medium hover:border-ink/40')}
        >
          <svg viewBox="0 0 100 100" className="size-12" aria-hidden>
            <path d={SHAPE_PATHS[shape]} fill="#C9973F" />
          </svg>
          {L(label)}
        </button>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- text blocks

interface BlockLine {
  /** Live event field (bindings.ts); the line is skipped when the event has nothing there. */
  bind?: string;
  text?: string;
  font: string;
  size: number;
  weight?: number;
  italic?: boolean;
  upper?: boolean;
  ls?: number;
  /** Lines of text the box should fit (multi-line fields). */
  lines?: number;
}

interface TextBlock {
  id: string;
  label: string;
  lines: BlockLine[];
}

/** Ready-made text lockups for a blank canvas. Names, dates and venues stay linked to the event. */
function textBlocks(latin: boolean, display: string, body: string): TextBlock[] {
  const script = latin ? 'Great Vibes' : display;
  const serif = latin ? 'Cormorant Garamond' : body;
  const head = latin ? 'Playfair Display' : display;
  const text = latin ? 'Lora' : body;
  return [
    {
      id: 'names',
      label: 'Names',
      lines: [
        { bind: 'name1', font: script, size: 130 },
        { bind: 'connector', font: serif, size: 48, italic: latin },
        { bind: 'name2', font: script, size: 130 },
      ],
    },
    {
      id: 'save-date',
      label: 'Save the date',
      lines: [
        latin ? { text: 'Save the date', font: serif, size: 40, upper: true, ls: 0.3 } : { bind: 'headline', font: head, size: 56, weight: 700 },
        { bind: 'fnM.date', font: head, size: 88, weight: 700 },
        { bind: 'fnM.venue', font: text, size: 36 },
      ],
    },
    {
      id: 'invite',
      label: 'Invitation',
      lines: [
        { bind: 'invocation', font: serif, size: 34, italic: latin },
        { bind: 'hostLine', font: text, size: 34, lines: 3 },
        { bind: 'headline', font: head, size: 60, weight: 700 },
      ],
    },
    {
      id: 'when-where',
      label: 'When and where',
      lines: [
        { bind: 'fnM.name', font: head, size: 50, weight: 700, upper: latin, ls: latin ? 0.12 : 0 },
        { bind: 'fnM.datetime', font: text, size: 38 },
        { bind: 'fnM.venue', font: text, size: 38, weight: 600 },
        { bind: 'fnM.address', font: text, size: 30, lines: 2 },
      ],
    },
  ];
}

/**
 * Text blocks (Text panel): a styled lockup of a few lines, added as one group in the middle of
 * the page. Lines show the event's own names, dates and venue, and stay linked to them.
 */
export function TextBlocks({ data, language, ink, close }: { data: DesignData | null; language: string; ink: string; close: () => void }) {
  const L = useL();
  const lang = getLanguage(language);
  const latin = lang.script === 'Latn';
  const blocks = textBlocks(latin, lang.fonts.display, lang.fonts.body);
  // The previews use the blocks' own fonts (loaded once; the canvas would load them anyway).
  const families = [...new Set(blocks.flatMap((b) => b.lines.map((l) => l.font)))].join(',');
  useEffect(() => {
    for (const f of families.split(',')) void loadFamily(f, latin ? undefined : lang.script).catch(() => undefined);
  }, [families, latin, lang.script]);
  const shown = (b: BlockLine) => (b.bind ? (data ? displayText({ text: '', bind: b.bind }, data) : '') : L(b.text ?? ''));

  const insert = (block: TextBlock) => {
    const lines = block.lines.map((l) => ({ l, value: shown(l) })).filter((x) => x.value.trim());
    if (!lines.length) {
      toast.error(L('Add the names, date and venue in Details first.'));
      return;
    }
    const w = 860;
    const heights = lines.map(({ l }) => Math.round(l.size * 1.3 * (l.lines ?? 1)));
    const gaps = lines.map(({ l }) => Math.round(l.size * 0.22));
    const total = heights.reduce((a, h) => a + h, 0) + gaps.slice(0, -1).reduce((a, g) => a + g, 0);
    const group = newId('g');
    let y = Math.round(canvasHeight(useEditor.getState()) / 2 - total / 2);
    const els = lines.map(({ l, value }, i) => {
      const el = {
        id: newId('t'),
        type: 'text',
        x: (DESIGN_W - w) / 2,
        y,
        w,
        h: heights[i]!,
        rot: 0,
        opacity: 1,
        text: value,
        ...(l.bind ? { bind: l.bind } : {}),
        font: l.font,
        size: l.size,
        weight: l.weight ?? 400,
        italic: Boolean(l.italic),
        color: ink,
        align: 'center',
        lh: 1.2,
        ls: l.ls ?? 0,
        upper: Boolean(l.upper),
        effect: 'none',
        // Long names or venues shrink to their box instead of spilling out.
        fit: (l.lines ?? 1) === 1,
        group,
      } as DesignElement;
      y += heights[i]! + gaps[i]!;
      return el;
    });
    useEditor.getState().addMany(els);
    close();
  };

  return (
    <section className="flex flex-col gap-2">
      <h3 className="kicker">{L('Text blocks')}</h3>
      <div className="grid grid-cols-2 gap-2">
        {blocks.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => insert(b)}
            aria-label={L(b.label)}
            className="flex min-h-24 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border border-ink/10 bg-ink/[0.02] p-2 text-center hover:border-ink/40"
          >
            {b.lines.slice(0, 3).map((l, i) => {
              const v = shown(l);
              return v ? (
                <span
                  key={i}
                  className="line-clamp-1 max-w-full leading-tight"
                  style={{ fontFamily: `'${l.font}', serif`, fontSize: Math.max(10, Math.min(22, l.size / 4.5)), fontWeight: l.weight ?? 400, fontStyle: l.italic ? 'italic' : undefined, textTransform: l.upper ? 'uppercase' : undefined, letterSpacing: l.ls ? `${l.ls}em` : undefined }}
                >
                  {v}
                </span>
              ) : null;
            })}
          </button>
        ))}
      </div>
    </section>
  );
}
