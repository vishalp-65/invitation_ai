/**
 * Photo editing in the browser: crop / rotate / flip, then one pixel pipeline for the filters and
 * adjustments. The same code draws the live preview (small), the filter thumbnails (tiny) and the
 * saved photo (full size), so what the host sees is what guests get. The result is uploaded as a
 * normal photo, so the card, the video and the website all show it with no extra rendering.
 *
 * Speed: every per-channel step (exposure, warmth, contrast, curves, fade) is folded into three
 * 256-entry lookup tables; only saturation, split tone, vignette, grain and sharpen touch pixels
 * one by one. A 900 px preview renders in a few milliseconds.
 */

export interface Adjust {
  /** −100…100 */
  exposure: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  highlights: number;
  shadows: number;
  /** 0…100 */
  fade: number;
  vignette: number;
  grain: number;
  sharpen: number;
}

export const ADJUST_ZERO: Adjust = { exposure: 0, contrast: 0, saturation: 0, warmth: 0, tint: 0, highlights: 0, shadows: 0, fade: 0, vignette: 0, grain: 0, sharpen: 0 };

export const ADJUST_RANGES: Array<{ key: keyof Adjust; label: string; min: number }> = [
  { key: 'exposure', label: 'Brightness', min: -100 },
  { key: 'contrast', label: 'Contrast', min: -100 },
  { key: 'saturation', label: 'Saturation', min: -100 },
  { key: 'warmth', label: 'Warmth', min: -100 },
  { key: 'tint', label: 'Tint', min: -100 },
  { key: 'highlights', label: 'Highlights', min: -100 },
  { key: 'shadows', label: 'Shadows', min: -100 },
  { key: 'fade', label: 'Fade', min: 0 },
  { key: 'vignette', label: 'Vignette', min: 0 },
  { key: 'grain', label: 'Grain', min: 0 },
  { key: 'sharpen', label: 'Sharpen', min: 0 },
];

type Rgb = [number, number, number];

export interface FilterPreset {
  id: string;
  name: string;
  adjust: Partial<Adjust>;
  /** Black and white. */
  mono?: boolean;
  /** Split tone: colours pushed into the shadows and the highlights (0…1 strength). */
  tone?: { shadow: Rgb; highlight: Rgb; amount: number };
}

export const FILTER_PRESETS: readonly FilterPreset[] = [
  { id: 'none', name: 'Original', adjust: {} },
  { id: 'vivid', name: 'Vivid', adjust: { contrast: 18, saturation: 35, exposure: 4, sharpen: 20 } },
  { id: 'glow', name: 'Warm glow', adjust: { warmth: 35, exposure: 8, highlights: -10, shadows: 15, saturation: 10 } },
  { id: 'golden', name: 'Golden hour', adjust: { warmth: 55, tint: 8, contrast: 10, saturation: 15, vignette: 25 }, tone: { shadow: [120, 60, 20], highlight: [255, 210, 140], amount: 0.18 } },
  { id: 'haldi', name: 'Haldi', adjust: { warmth: 40, saturation: 25, exposure: 6, tint: -6 }, tone: { shadow: [140, 90, 0], highlight: [255, 225, 90], amount: 0.2 } },
  { id: 'rose', name: 'Rose', adjust: { exposure: 6, contrast: -6, tint: 18, fade: 10 }, tone: { shadow: [120, 40, 70], highlight: [255, 200, 215], amount: 0.22 } },
  { id: 'pastel', name: 'Soft pastel', adjust: { exposure: 12, contrast: -22, saturation: -18, fade: 22, highlights: -12 } },
  { id: 'dreamy', name: 'Dreamy', adjust: { exposure: 14, contrast: -15, fade: 18, warmth: 12, vignette: 18 } },
  { id: 'cool', name: 'Cool breeze', adjust: { warmth: -35, tint: -4, contrast: 8, saturation: -5 } },
  { id: 'cinema', name: 'Cinema', adjust: { contrast: 22, saturation: -8, shadows: -10, vignette: 30 }, tone: { shadow: [0, 80, 100], highlight: [255, 170, 90], amount: 0.28 } },
  { id: 'royal', name: 'Royal', adjust: { contrast: 28, warmth: 18, saturation: 18, shadows: -18, vignette: 35 } },
  { id: 'matte', name: 'Matte', adjust: { contrast: -10, fade: 30, saturation: -12 } },
  { id: 'film', name: 'Film', adjust: { contrast: 10, fade: 16, warmth: 10, grain: 30, saturation: -6 }, tone: { shadow: [30, 70, 60], highlight: [255, 235, 200], amount: 0.14 } },
  { id: 'vintage', name: 'Vintage', adjust: { contrast: -8, fade: 25, warmth: 30, saturation: -30, grain: 25, vignette: 30 }, tone: { shadow: [90, 60, 40], highlight: [250, 225, 180], amount: 0.25 } },
  { id: 'sepia', name: 'Sepia', adjust: { contrast: 6, fade: 10 }, mono: true, tone: { shadow: [80, 50, 25], highlight: [245, 220, 180], amount: 0.6 } },
  { id: 'noir', name: 'Noir', adjust: { contrast: 40, shadows: -15, vignette: 35, sharpen: 15 }, mono: true },
  { id: 'silver', name: 'Silver', adjust: { contrast: -6, exposure: 8, fade: 14 }, mono: true },
];

export interface PhotoCrop {
  /** Width ÷ height, or null for the photo's own shape. */
  aspect: number | null;
  /** 1…3 */
  zoom: number;
  /** Pan inside the spare room, −1…1. */
  x: number;
  y: number;
}

export interface PhotoEdit {
  /** Preset id (FILTER_PRESETS) or a saved filter "my:<id>". */
  preset: string;
  /** How strongly the preset applies, 0…100. */
  strength: number;
  adjust: Adjust;
  crop: PhotoCrop;
  rotate: 0 | 90 | 180 | 270;
  flip: boolean;
}

export const EDIT_DEFAULT: PhotoEdit = { preset: 'none', strength: 100, adjust: ADJUST_ZERO, crop: { aspect: null, zoom: 1, x: 0, y: 0 }, rotate: 0, flip: false };

export const isEdited = (e: PhotoEdit) =>
  e.preset !== 'none' || e.rotate !== 0 || e.flip || e.crop.aspect !== null || e.crop.zoom !== 1 || (Object.keys(e.adjust) as Array<keyof Adjust>).some((k) => e.adjust[k] !== 0);

// ---------------- the host's own filters (kept on this device) ----------------

const MINE_KEY = 'noyta:photo-filters';

export function myFilters(): FilterPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const list = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as FilterPreset[];
    return Array.isArray(list) ? list.filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string').slice(0, 24) : [];
  } catch {
    return [];
  }
}

export function saveMyFilter(name: string, from: FilterPreset): FilterPreset[] {
  const f: FilterPreset = { ...from, id: `my:${Date.now().toString(36)}`, name: name.trim().slice(0, 24) || 'My filter' };
  const next = [f, ...myFilters()].slice(0, 24);
  localStorage.setItem(MINE_KEY, JSON.stringify(next));
  return next;
}

export function deleteMyFilter(id: string): FilterPreset[] {
  const next = myFilters().filter((f) => f.id !== id);
  localStorage.setItem(MINE_KEY, JSON.stringify(next));
  return next;
}

export const findPreset = (id: string, mine: readonly FilterPreset[] = []) => FILTER_PRESETS.find((p) => p.id === id) ?? mine.find((p) => p.id === id) ?? FILTER_PRESETS[0]!;

/** The preset (scaled by strength) plus the host's own slider changes, as one recipe. */
export function recipeOf(edit: PhotoEdit, mine: readonly FilterPreset[] = []): FilterPreset {
  const p = findPreset(edit.preset, mine);
  const k = edit.strength / 100;
  const adjust = { ...ADJUST_ZERO };
  for (const key of Object.keys(adjust) as Array<keyof Adjust>) adjust[key] = (p.adjust[key] ?? 0) * k + edit.adjust[key];
  return { id: 'recipe', name: p.name, adjust, mono: p.mono && k >= 0.5, tone: p.tone ? { ...p.tone, amount: p.tone.amount * k } : undefined };
}

// ---------------- pixels ----------------

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function channelLut(a: Adjust, channel: 0 | 1 | 2): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256);
  const gain = 2 ** (a.exposure / 100);
  const warm = a.warmth / 100;
  const tint = a.tint / 100;
  const cGain = 1 + (a.contrast / 100) * (a.contrast > 0 ? 0.8 : 0.6);
  const sh = a.shadows / 100;
  const hi = a.highlights / 100;
  const fade = a.fade / 100;
  const chGain = channel === 0 ? 1 + warm * 0.14 + tint * 0.04 : channel === 1 ? 1 - tint * 0.1 : 1 - warm * 0.16 + tint * 0.04;
  for (let i = 0; i < 256; i++) {
    let v = (i / 255) * gain * chGain;
    v = (v - 0.5) * cGain + 0.5;
    v = clamp01(v);
    v += sh * 0.45 * v * (1 - v) * (1 - v);
    v += hi * 0.45 * v * v * (1 - v);
    v = 0.14 * fade + v * (1 - 0.24 * fade);
    lut[i] = Math.round(clamp01(v) * 255);
  }
  return lut;
}

/** Applies a recipe to pixels in place. `seed` keeps the grain the same between renders. */
export function applyRecipe(img: ImageData, r: FilterPreset, seed = 7) {
  const a = { ...ADJUST_ZERO, ...r.adjust };
  const d = img.data;
  const w = img.width;
  const h = img.height;
  const lr = channelLut(a, 0);
  const lg = channelLut(a, 1);
  const lb = channelLut(a, 2);
  const sat = r.mono ? 0 : 1 + a.saturation / 100;
  const tone = r.tone && r.tone.amount > 0 ? r.tone : null;
  const vig = a.vignette / 100;
  const grain = (a.grain / 100) * 46;
  const cx = w / 2;
  const cy = h / 2;
  const maxD = Math.hypot(cx, cy);
  let s = seed >>> 0 || 1;
  for (let y = 0; y < h; y++) {
    const dy = (y - cy) / maxD;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let R = lr[d[i]!]!;
      let G = lg[d[i + 1]!]!;
      let B = lb[d[i + 2]!]!;
      if (sat !== 1 || tone) {
        const L = 0.299 * R + 0.587 * G + 0.114 * B;
        R = L + (R - L) * sat;
        G = L + (G - L) * sat;
        B = L + (B - L) * sat;
        if (tone) {
          const t = L / 255;
          const ws = (1 - t) * tone.amount;
          const wh = t * tone.amount;
          // Soft light toward the tone colour, weighted by how dark / light the pixel is.
          R += (tone.shadow[0] - 128) * ws + (tone.highlight[0] - 128) * wh;
          G += (tone.shadow[1] - 128) * ws + (tone.highlight[1] - 128) * wh;
          B += (tone.shadow[2] - 128) * ws + (tone.highlight[2] - 128) * wh;
        }
      }
      if (vig > 0) {
        const dx = (x - cx) / maxD;
        const dd = Math.sqrt(dx * dx + dy * dy);
        const t = dd < 0.45 ? 0 : (dd - 0.45) / 0.55;
        const f = 1 - vig * 0.75 * t * t * (3 - 2 * t);
        R *= f;
        G *= f;
        B *= f;
      }
      if (grain > 0) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const n = ((s >>> 8) / 16777216 - 0.5) * grain;
        R += n;
        G += n;
        B += n;
      }
      d[i] = R;
      d[i + 1] = G;
      d[i + 2] = B;
    }
  }
  if (a.sharpen > 0) sharpen(img, a.sharpen / 100);
}

function sharpen(img: ImageData, amount: number) {
  const { width: w, height: h, data: d } = img;
  const src = new Uint8ClampedArray(d);
  const k = amount * 0.9;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = src[i + c]!;
        const avg = (src[i + c - 4]! + src[i + c + 4]! + src[i + c - w * 4]! + src[i + c + w * 4]!) / 4;
        d[i + c] = v + (v - avg) * k;
      }
    }
  }
}

// ---------------- geometry ----------------

type Source = ImageBitmap | HTMLCanvasElement | HTMLImageElement;
const sizeOf = (s: Source) => ('naturalWidth' in s ? { w: s.naturalWidth, h: s.naturalHeight } : { w: s.width, h: s.height });

/** The crop rectangle, in the rotated photo's own pixels. */
export function cropRect(srcW: number, srcH: number, edit: Pick<PhotoEdit, 'crop' | 'rotate'>) {
  const turned = edit.rotate === 90 || edit.rotate === 270;
  const W = turned ? srcH : srcW;
  const H = turned ? srcW : srcH;
  const aspect = edit.crop.aspect ?? W / H;
  let cw = W;
  let ch = W / aspect;
  if (ch > H) {
    ch = H;
    cw = H * aspect;
  }
  cw /= edit.crop.zoom;
  ch /= edit.crop.zoom;
  const x = (W - cw) / 2 + ((W - cw) / 2) * edit.crop.x;
  const y = (H - ch) / 2 + ((H - ch) / 2) * edit.crop.y;
  return { x, y, w: cw, h: ch, W, H };
}

/** Draws the edited photo into a new canvas no bigger than `maxSide`. */
export function renderEdit(src: Source, edit: PhotoEdit, maxSide: number, mine: readonly FilterPreset[] = [], opts: { square?: boolean; into?: HTMLCanvasElement } = {}): HTMLCanvasElement {
  const { w: sw, h: sh } = sizeOf(src);
  const geo = opts.square ? { ...edit, crop: { aspect: 1, zoom: 1, x: 0, y: 0 } } : edit;
  const c = cropRect(sw, sh, geo);
  const scale = Math.min(1, maxSide / Math.max(c.w, c.h));
  const canvas = opts.into ?? document.createElement('canvas');
  const w = Math.max(1, Math.round(c.w * scale));
  const h = Math.max(1, Math.round(c.h * scale));
  // Setting the size clears the canvas and resets its transform; skip it when unchanged.
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(canvas.width / c.w, canvas.height / c.h);
  ctx.translate(-c.x, -c.y);
  ctx.translate(c.W / 2, c.H / 2);
  ctx.rotate((edit.rotate * Math.PI) / 180);
  if (edit.flip) ctx.scale(-1, 1);
  ctx.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  const recipe = recipeOf(edit, mine);
  const plain = recipe.id === 'recipe' && !recipe.mono && !recipe.tone && Object.values(recipe.adjust).every((v) => v === 0);
  if (!plain) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyRecipe(img, recipe);
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

/** Downscaled copy for fast previews. */
export function shrinkTo(src: ImageBitmap, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * scale);
  c.height = Math.round(src.height * scale);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/**
 * Loads a stored photo for editing. Pixels can only be read from images served with CORS, and a
 * CDN may hold a copy cached without the header, so a second try asks for a fresh copy.
 */
export async function loadForEdit(url: string): Promise<ImageBitmap> {
  const tries = [url, `${url}${url.includes('?') ? '&' : '?'}edit=1`];
  let last: unknown;
  for (const u of tries) {
    try {
      const res = await fetch(u, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) throw new Error(String(res.status));
      return await createImageBitmap(await res.blob());
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('Could not open the photo');
}

/** WebP when the browser can write it, else JPEG. */
export async function toUploadBlob(canvas: HTMLCanvasElement, quality = 0.88): Promise<Blob> {
  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob('image/webp');
  const out = webp && webp.type === 'image/webp' ? webp : await toBlob('image/jpeg');
  if (!out) throw new Error('Could not save the photo');
  return out;
}
