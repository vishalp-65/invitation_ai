/**
 * On-page edits (zod-free, safe for the guest bundle): the host moves, resizes, rotates and
 * recolours single words and photos right on the website preview. Each edit is keyed by the
 * element's `data-e` key and stored in `doc.edits`; the page turns them into one small
 * stylesheet, so guests get the same look without any editor code.
 *
 * Photos have two layers: the frame (moves, resizes, rotates, crop, shape, border, shadow,
 * overlay colour) and the image inside it (focus point, zoom, flip, look and adjustments).
 */

/** Photo looks (CSS filters, cheap on phones). */
export const SITE_EDIT_FILTERS = ['none', 'warm', 'cool', 'bw', 'sepia', 'vivid', 'fade', 'soft', 'golden', 'drama'] as const;
export type SiteEditFilter = (typeof SITE_EDIT_FILTERS)[number];

export const SITE_EDIT_FILTER_LABEL: Record<SiteEditFilter, string> = {
  none: 'Original',
  warm: 'Warm',
  cool: 'Cool',
  bw: 'B & W',
  sepia: 'Sepia',
  vivid: 'Vivid',
  fade: 'Faded',
  soft: 'Soft',
  golden: 'Golden',
  drama: 'Drama',
};

export const SITE_EDIT_FILTER_CSS: Record<SiteEditFilter, string> = {
  none: '',
  warm: 'sepia(0.18) saturate(1.25) brightness(1.04)',
  cool: 'hue-rotate(-12deg) saturate(1.05) brightness(1.03)',
  bw: 'grayscale(1) contrast(1.08)',
  sepia: 'sepia(0.75) contrast(1.02)',
  vivid: 'saturate(1.5) contrast(1.08)',
  fade: 'contrast(0.85) brightness(1.08) saturate(0.8)',
  soft: 'brightness(1.06) contrast(0.92) saturate(1.08)',
  golden: 'sepia(0.35) saturate(1.4) hue-rotate(-8deg) brightness(1.05)',
  drama: 'contrast(1.3) saturate(0.85) brightness(0.95)',
};

/** Photo frame shapes ("design" = the layout's own). */
export const SITE_EDIT_SHAPES = ['design', 'square', 'rounded', 'circle', 'arch'] as const;
export type SiteEditShape = (typeof SITE_EDIT_SHAPES)[number];
export const SITE_EDIT_SHAPE_LABEL: Record<SiteEditShape, string> = { design: 'Design', square: 'Square', rounded: 'Rounded', circle: 'Circle', arch: 'Arch' };
const SHAPE_RADIUS: Record<SiteEditShape, string> = { design: '', square: '0', rounded: '18px', circle: '50%', arch: '999px 999px 0 0' };

/** Colour over a photo: all over, fading up from the bottom, or darker edges. */
export const SITE_EDIT_OVERLAYS = ['solid', 'fade', 'vignette'] as const;
export type SiteEditOverlay = (typeof SITE_EDIT_OVERLAYS)[number];

/** Fonts the host can pick for a single text (Google Fonts; Latin + Devanagari families). */
export const SITE_EDIT_FONTS = [
  'Playfair Display',
  'Cormorant Garamond',
  'DM Serif Display',
  'Cinzel',
  'Marcellus',
  'Lora',
  'Abril Fatface',
  'Poppins',
  'Montserrat',
  'Great Vibes',
  'Dancing Script',
  'Allura',
  'Pinyon Script',
  'Alex Brush',
  'Caveat',
  'Yatra One',
  'Rozha One',
  'Kalam',
  'Tiro Devanagari Hindi',
] as const;

/** One element's changes. Every field is optional: unset = the design's own. */
export interface SiteEdit {
  /** Offset from its place in the layout, CSS px. */
  x?: number;
  y?: number;
  /** Size (1 = as designed). */
  s?: number;
  /** Rotation, degrees. */
  r?: number;
  /** Layer: higher sits on top of its neighbours. */
  z?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  font?: string;
  /** Opacity 0.1–1. */
  o?: number;
  /** Text glow / photo drop shadow. */
  shadow?: boolean;
  hidden?: boolean;
  /** The host's own words for text that comes from the invitation details (names, headline…). */
  text?: string;
  // ---- photos ----
  /** A different photo (media asset id) for this place on the page. */
  asset?: string;
  /** Focus point (0–100 %) and zoom (1–4) of the image inside its frame. */
  fx?: number;
  fy?: number;
  zoom?: number;
  /** Mirror the image. */
  flip?: boolean;
  filter?: SiteEditFilter;
  /** Brightness / contrast / saturation (1 = as is) and blur (px). */
  br?: number;
  ct?: number;
  sa?: number;
  bl?: number;
  /** Crop: % cut from each edge of the frame. */
  cT?: number;
  cR?: number;
  cB?: number;
  cL?: number;
  shape?: SiteEditShape;
  /** Border width (px) and colour. */
  bw?: number;
  bc?: string;
  /** Overlay colour, strength (0–0.9) and kind. */
  ov?: string;
  ova?: number;
  ovk?: SiteEditOverlay;
}

export const SITE_EDIT_KEY = /^[a-z0-9_][a-z0-9._-]{1,63}$/;
export const SITE_EDITS_MAX = 400;
const HEX = /^#[0-9a-fA-F]{6}$/;

const num = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

function rgba(hex: string, a: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${r2(a)})`;
}

/** CSS `clip-path` for a photo crop (+ the shape's corners), or '' when uncropped. */
export function siteEditClip(e: SiteEdit): string {
  const t = num(e.cT ?? 0, 0, 45);
  const r = num(e.cR ?? 0, 0, 45);
  const b = num(e.cB ?? 0, 0, 45);
  const l = num(e.cL ?? 0, 0, 45);
  if (!t && !r && !b && !l) return '';
  const radius = SHAPE_RADIUS[e.shape ?? 'design'];
  return `inset(${r2(t)}% ${r2(r)}% ${r2(b)}% ${r2(l)}%${radius ? ` round ${radius}` : ''})`;
}

/** CSS `filter` for a photo's look + adjustments. */
export function siteEditFilter(e: SiteEdit): string {
  const f: string[] = [];
  if (e.filter && e.filter in SITE_EDIT_FILTER_CSS && SITE_EDIT_FILTER_CSS[e.filter]) f.push(SITE_EDIT_FILTER_CSS[e.filter]);
  if (e.br !== undefined && e.br !== 1) f.push(`brightness(${r2(num(e.br, 0.3, 2))})`);
  if (e.ct !== undefined && e.ct !== 1) f.push(`contrast(${r2(num(e.ct, 0.3, 2))})`);
  if (e.sa !== undefined && e.sa !== 1) f.push(`saturate(${r2(num(e.sa, 0, 2.5))})`);
  if (e.bl) f.push(`blur(${r2(num(e.bl, 0, 12))}px)`);
  return f.join(' ');
}

/**
 * The page stylesheet for a set of edits. Values are validated by the schema on save; they are
 * clamped again here so an old or hand-made document can never break out of its rule.
 */
export function siteEditsCss(edits: Record<string, SiteEdit> | undefined): string {
  if (!edits) return '';
  let css = '';
  for (const [key, e] of Object.entries(edits)) {
    if (!SITE_EDIT_KEY.test(key)) continue;
    const k = `[data-e="${key}"]`;
    // The moving box: the text itself, a photo's wrapper, the frame a key-carrying <img> sits in
    // when that parent is marked as its own frame (`data-ef`), else the <img> itself (a layout
    // design's photo inside a bigger block must not drag the block along).
    // `:has()` stays inside `:is()`, whose list is forgiving: browsers without `:has()` still
    // apply the other parts instead of dropping the whole rule.
    const box = `:is(${k}:not(img),:not([data-ef])>img${k},[data-ef]:has(>img${k}))`;
    const frame = `:is([data-ek="photo"]${k}:not(img),:not([data-ef])>img[data-ek="photo"]${k},[data-ef]:has(>img[data-ek="photo"]${k}))`;
    const text = `[data-ek="text"]${k}`;
    const img = `img${k},${k}>img`;

    const d: string[] = [];
    if (e.x || e.y) d.push(`translate:${r2(num(e.x ?? 0, -1500, 1500))}px ${r2(num(e.y ?? 0, -3000, 3000))}px`);
    if (e.s && e.s !== 1) d.push(`scale:${r2(num(e.s, 0.2, 4))}`);
    if (e.r) d.push(`rotate:${r2(num(e.r, -180, 180))}deg`);
    if (e.z) d.push(`z-index:${Math.round(num(e.z, -5, 30))}`);
    if (e.o !== undefined && e.o < 1) d.push(`opacity:${r2(num(e.o, 0.1, 1))}!important`);
    if (d.length) css += `${box}{${d.join(';')}}`;
    // z-index needs a positioned element; leave the layout's absolute ones alone.
    if (e.z) css += `${box}:not(.absolute):not(.fixed){position:relative}`;

    const t: string[] = [];
    if (e.color && HEX.test(e.color)) t.push(`color:${e.color}!important`);
    if (e.align) t.push(`text-align:${e.align === 'left' ? 'left' : e.align === 'right' ? 'right' : 'center'}!important`);
    if (e.bold !== undefined) t.push(`font-weight:${e.bold ? 700 : 400}!important`);
    if (e.italic !== undefined) t.push(`font-style:${e.italic ? 'italic' : 'normal'}!important`);
    if (e.font && /^[A-Za-z0-9 ]{2,40}$/.test(e.font)) t.push(`font-family:"${e.font}",serif!important`);
    if (e.shadow) t.push('text-shadow:0 2px 14px rgb(0 0 0/0.5)');
    if (t.length) css += `${text}{${t.join(';')}}`;

    // Photo frame.
    const f: string[] = [];
    const radius = SHAPE_RADIUS[e.shape ?? 'design'];
    if (radius) f.push(`border-radius:${radius}!important`, 'overflow:hidden');
    const clip = siteEditClip(e);
    if (clip) f.push(`clip-path:${clip}`);
    if (e.bw) f.push(`outline:${r2(num(e.bw, 0, 16))}px solid ${e.bc && HEX.test(e.bc) ? e.bc : '#ffffff'}`, 'outline-offset:0');
    const photoShadow = e.shadow ? '0 22px 44px -18px rgb(0 0 0/0.6)' : '';
    if (photoShadow) f.push(`box-shadow:${photoShadow}!important`);
    if (f.length) css += `${frame}{${f.join(';')}}`;

    // Image inside the frame.
    const p: string[] = [];
    const fx = r2(num(e.fx ?? 50, 0, 100));
    const fy = r2(num(e.fy ?? 50, 0, 100));
    if (e.fx !== undefined || e.fy !== undefined) p.push(`object-position:${fx}% ${fy}%!important`);
    if (e.zoom && e.zoom > 1) p.push(`transform:scale(${r2(num(e.zoom, 1, 4))})!important`, `transform-origin:${fx}% ${fy}%!important`);
    const filter = siteEditFilter(e);
    if (filter) p.push(`filter:${filter}`);
    if (p.length) css += `${img}{${p.join(';')}}`;
    // Mirror: an image in its own frame flips alone; an image that is its own box keeps its size too.
    if (e.flip) {
      const s = e.s && e.s !== 1 ? r2(num(e.s, 0.2, 4)) : 1;
      css += `:is([data-ef]>img${k},${k}>img){scale:-1 1}:not([data-ef])>img${k}{scale:${-s} ${s}}`;
    }

    // Overlay: the frame shows the colour and the photo fades into it (no extra elements). Only
    // where the photo has a frame of its own: an <img> can't tint itself this way.
    if (e.ov && HEX.test(e.ov) && e.ova) {
      const a = num(e.ova, 0, 0.9);
      const m = (e.ovk ?? 'solid') === 'solid' ? `opacity:${r2(1 - a)}` : (() => {
        const g = e.ovk === 'fade' ? `linear-gradient(to top,${rgba('#000000', 1 - a)},#000 65%)` : `radial-gradient(closest-side,#000 55%,${rgba('#000000', 1 - a)})`;
        return `-webkit-mask-image:${g};mask-image:${g}`;
      })();
      css += `:is([data-ek="photo"]${k}:not(img),[data-ef]:has(>img${k})){background-color:${e.ov}!important}:is([data-ef]>img${k},${k}>img){${m}}`;
    }

    if (e.hidden) css += `.inv-root:not(.inv-editing) ${box}{display:none!important}.inv-editing ${box}{opacity:.3!important;outline:1.5px dashed currentColor;outline-offset:2px}`;
  }
  return css;
}

/** Fonts the edits use (for the Google Fonts request). */
export function siteEditFonts(edits: Record<string, SiteEdit> | undefined): string[] {
  if (!edits) return [];
  return [...new Set(Object.values(edits).map((e) => e.font).filter((f): f is string => Boolean(f && /^[A-Za-z0-9 ]{2,40}$/.test(f))))];
}
