/**
 * Which paid things a design uses. Free users may use everything in the editor; an output
 * (image, PDF, video, website) of a design that uses any of these has to be bought.
 *
 * Blank designs are judged on their content: everything on them was put there by the user.
 * Template designs only count what the user added (the `pro` tags the editor writes), so a
 * template's own painted flowers or glow never turn a free template into a paid one. A tag only
 * counts while the content still uses that thing (switching back to a free font clears it).
 *
 * The tags are written by the client, so they only drive the editor's hints. The API decides
 * on outputs with an allowance worked out from the template itself (designPaidUses' 2nd arg).
 *
 * Zod-free on purpose (see bundle-size rules).
 */
import { ART_PATH } from '../art/library.js';
import { BLANK_TEMPLATE_ID } from './constants.js';
import { FREE_DESIGN, PAID_KEYS, type PaidKey } from './paid-keys.js';
import type { DesignDoc, DesignElement, DesignPage, PageBackground } from './schema.js';

export { FREE_DESIGN, PAID_KEYS, type PaidKey } from './paid-keys.js';

/** Stickers (art library keys) that are premium. Everything else in the sticker library is free. */
export const PREMIUM_ART_ASSETS: ReadonlySet<string> = new Set([
  'couple',
  'bloom-corner',
  'bloom-ring',
  'bloom-frame',
  'greenery',
  'line-flower',
  'glossy-balloons',
  'gold-dust',
  'lace-band',
  'wash',
  'peacock',
  'elephant',
  'chhatri',
  'henna-hand',
  'butterfly',
  'arch-panel',
  'geo-frame',
  'gold-ring',
  'fireworks',
  'color-burst',
]);

/** Premium fonts: the rarer calligraphy and display faces. Indian-script fonts stay free. */
export const PREMIUM_FONTS: ReadonlySet<string> = new Set([
  'Bonheur Royale',
  'Imperial Script',
  'Corinthia',
  'Mea Culpa',
  'Ephesis',
  'Monsieur La Doulaise',
  'Mrs Saint Delafield',
  'Ms Madi',
  'Italiana',
  'Bodoni Moda',
  'Playfair Display SC',
  'Yeseva One',
]);

/** Painted art files (backgrounds and overlays, /art/<id>.webp) that are premium. */
export const PREMIUM_ART_FILES: ReadonlySet<string> = new Set([
  'maroon-velvet',
  'teal-wall',
  'night-navy',
  'sky-wash',
  'rose-arch',
  'rose-cluster',
  'pressed-wreath',
  'peony-corner',
  'blush-corner',
  'autumn-crown',
  'marigold-toran',
  'marigold-side',
  'lotus-pond',
  'jharokha-arch',
  'fairy-lights',
  'daisies',
]);

const PAINTED_MASKS = new Set(['blob', 'brush', 'soft-arch']);

/**
 * `/art/<id>.webp` → id, or null for anything else (an own photo, a data URL…). Saved designs
 * keep library art as this relative path, so only that form counts: a photo hosted elsewhere at
 * `…/art/x.webp` is still an own photo.
 */
export function artFileId(src: string | null | undefined): string | null {
  if (!src || !src.startsWith(ART_PATH)) return null;
  const m = /^([a-z0-9-]+)\.webp$/.exec(src.slice(ART_PATH.length));
  return m ? m[1]! : null;
}

export const isPremiumArtFile = (src: string | null | undefined) => {
  const id = artFileId(src);
  return id !== null && PREMIUM_ART_FILES.has(id);
};

/** An own photo (an upload or an AI picture), as opposed to the built-in art library. */
export const isOwnPhoto = (src: string | null | undefined): src is string => Boolean(src) && artFileId(src) === null && !src!.startsWith('data:');

/**
 * One paid thing a layer or background uses, with a name precise enough to compare with what a
 * template itself uses (`font:Corinthia`, `art:peacock`, `text:glow`…). Own photos are named
 * by their URL and never come from a template.
 */
type PaidFeature = readonly [PaidKey, string];

/** Paid things a layer's content uses right now, by name (ignores who put them there). */
export function elementPaidFeatures(el: DesignElement): PaidFeature[] {
  const out: PaidFeature[] = [];
  if (el.anim && el.anim !== 'auto' && el.anim !== 'none') out.push(['effect', `anim:${el.anim}`]);
  switch (el.type) {
    case 'text':
      if (PREMIUM_FONTS.has(el.font)) out.push(['font', `font:${el.font}`]);
      if (el.effect !== 'none') out.push(['effect', `text:${el.effect}`]);
      if (el.curve !== undefined && el.curve !== 0) out.push(['effect', 'curve']);
      break;
    case 'art':
      if (PREMIUM_ART_ASSETS.has(el.asset)) out.push(['asset', `art:${el.asset}`]);
      break;
    case 'image':
      if (isOwnPhoto(el.src)) out.push(['photo', `photo:${el.src}`]);
      if (isPremiumArtFile(el.src)) out.push(['asset', `file:${artFileId(el.src)}`]);
      if (el.filter && el.filter !== 'none') out.push(['effect', `filter:${el.filter}`]);
      if (el.fade) out.push(['effect', `fade:${el.fade}`]);
      if (el.blend) out.push(['effect', `blend:${el.blend}`]);
      if (PAINTED_MASKS.has(el.mask)) out.push(['effect', `mask:${el.mask}`]);
      break;
    case 'shape':
      break;
  }
  return out;
}

/** Paid things a page background uses right now, by name. */
export function backgroundPaidFeatures(bg: PageBackground): PaidFeature[] {
  const out: PaidFeature[] = [];
  if (isOwnPhoto(bg.image)) out.push(['photo', `photo:${bg.image}`]);
  if (isPremiumArtFile(bg.image)) out.push(['asset', `file:${artFileId(bg.image)}`]);
  if (bg.gradient !== 'none') out.push(['effect', `gradient:${bg.gradient}`]);
  if ((bg.imageBlur ?? 0) > 0) out.push(['effect', 'blur']);
  return out;
}

const keysOf = (features: readonly PaidFeature[]): PaidKey[] => PAID_KEYS.filter((k) => features.some(([f]) => f === k));

/** Paid things a layer's content uses right now (ignores who put them there). */
export function elementPaidKeys(el: DesignElement): PaidKey[] {
  return keysOf(elementPaidFeatures(el));
}

/** Paid things a page background uses right now. */
export function backgroundPaidKeys(bg: PageBackground): PaidKey[] {
  return keysOf(backgroundPaidFeatures(bg));
}

/**
 * What a design's starting template already uses for free: its premium stickers, fonts and
 * effects, and its page count. Worked out from the template's own layout (see the API's
 * paid check), never from anything the client sends.
 */
export interface PaidAllowance {
  features: ReadonlySet<string>;
  pages: number;
}

/** The allowance of one or more builds of a template (e.g. in the event's and the sample language). */
export function paidAllowance(docs: readonly DesignDoc[]): PaidAllowance {
  const features = new Set<string>();
  let pages = 0;
  for (const doc of docs) {
    pages = Math.max(pages, doc.pages.length);
    for (const p of doc.pages) {
      for (const [k, f] of backgroundPaidFeatures(p.bg)) if (k !== 'photo') features.add(f);
      for (const el of p.elements) for (const [k, f] of elementPaidFeatures(el)) if (k !== 'photo') features.add(f);
    }
  }
  return { features, pages };
}

/**
 * New `pro` tags after a change: keys the change touched are re-judged from the content, the
 * others keep their old tags. `touched = 'all'` for a layer the user just added.
 */
export function retag(oldTags: readonly PaidKey[] | undefined, nowKeys: readonly PaidKey[], touched: ReadonlySet<PaidKey> | 'all'): PaidKey[] | undefined {
  const next = new Set<PaidKey>();
  for (const k of oldTags ?? []) if (touched !== 'all' && !touched.has(k)) next.add(k);
  for (const k of nowKeys) if (touched === 'all' || touched.has(k)) next.add(k);
  const out = PAID_KEYS.filter((k) => next.has(k));
  return out.length ? out : undefined;
}

/** Which paid keys a patch of these fields can change. */
const FIELD_KEYS: Record<string, PaidKey[]> = {
  font: ['font'],
  asset: ['asset'],
  src: ['photo', 'asset'],
  image: ['photo', 'asset'],
  anim: ['effect'],
  effect: ['effect'],
  curve: ['effect'],
  filter: ['effect'],
  fade: ['effect'],
  blend: ['effect'],
  mask: ['effect'],
  gradient: ['effect'],
  imageBlur: ['effect'],
};

export function touchedKeys(patch: object): Set<PaidKey> {
  const out = new Set<PaidKey>();
  for (const f of Object.keys(patch)) for (const k of FIELD_KEYS[f] ?? []) out.add(k);
  return out;
}

export interface PaidUse {
  key: PaidKey;
  /** Page index (0-based) and layer id, so the editor can point at it. */
  page: number;
  id?: string;
}

export interface PaidSummary {
  uses: PaidUse[];
  /** Distinct own photos in the design. */
  photos: number;
  pages: number;
  /** True when an output of this design has to be bought. */
  paid: boolean;
  /** Paid keys used, in PAID_KEYS order. */
  keys: PaidKey[];
}

const counts = (tags: readonly PaidKey[] | undefined, now: readonly PaidKey[], blank: boolean): PaidKey[] => (blank ? [...now] : now.filter((k) => tags?.includes(k)));

// Designs are immutable in the editor: a layer or background that didn't change keeps its
// object, so its keys are remembered (the badge re-checks the design on every drag frame).
const elKeys = new WeakMap<DesignElement, PaidKey[]>();
const bgKeys = new WeakMap<PageBackground, PaidKey[]>();
const keysOfElement = (el: DesignElement) => {
  let k = elKeys.get(el);
  if (!k) elKeys.set(el, (k = elementPaidKeys(el)));
  return k;
};
const keysOfBackground = (bg: PageBackground) => {
  let k = bgKeys.get(bg);
  if (!k) bgKeys.set(bg, (k = backgroundPaidKeys(bg)));
  return k;
};

const elFeatures = new WeakMap<DesignElement, PaidFeature[]>();
const bgFeatures = new WeakMap<PageBackground, PaidFeature[]>();
const featuresOfElement = (el: DesignElement) => {
  let f = elFeatures.get(el);
  if (!f) elFeatures.set(el, (f = elementPaidFeatures(el)));
  return f;
};
const featuresOfBackground = (bg: PageBackground) => {
  let f = bgFeatures.get(bg);
  if (!f) bgFeatures.set(bg, (f = backgroundPaidFeatures(bg)));
  return f;
};

/** Keys of these features that the template's allowance doesn't cover (own photos always count). */
const beyond = (features: readonly PaidFeature[], a: PaidAllowance): PaidKey[] => keysOf(features.filter(([k, f]) => k === 'photo' || !a.features.has(f)));

/**
 * Every paid thing a design uses.
 *
 * - No `allowance` (the editor's badge): blank designs count all content, template designs only
 *   the `pro` tags the editor wrote (see the file comment).
 * - With an `allowance` (the API, before a paid output): the tags are ignored, since the client
 *   writes them. Anything beyond what the starting template itself uses counts; `null` = no
 *   template (blank canvas or an unknown id), so all content counts.
 */
export function designPaidUses(doc: DesignDoc | null | undefined, allowance?: PaidAllowance | null): PaidSummary {
  const uses: PaidUse[] = [];
  if (!doc) return { uses, photos: 0, pages: 0, paid: false, keys: [] };
  const judged = allowance !== undefined;
  const blank = judged ? allowance === null : doc.templateId === BLANK_TEMPLATE_ID;
  const freePages = Math.max(FREE_DESIGN.pages, allowance?.pages ?? 0);
  const bgKeysNow = (bg: PageBackground) => (allowance ? beyond(featuresOfBackground(bg), allowance) : counts(bg.pro, keysOfBackground(bg), blank));
  const elKeysNow = (el: DesignElement) => (allowance ? beyond(featuresOfElement(el), allowance) : counts(el.pro, keysOfElement(el), blank));
  const photos = new Set<string>();
  const photoUses: PaidUse[] = [];
  doc.pages.forEach((p: DesignPage, i) => {
    if (i >= freePages && (blank || judged || p.pro?.includes('page'))) uses.push({ key: 'page', page: i });
    for (const k of bgKeysNow(p.bg)) {
      if (k === 'photo') {
        photos.add(p.bg.image!);
        photoUses.push({ key: k, page: i });
      } else uses.push({ key: k, page: i });
    }
    for (const el of p.elements) {
      if (el.hidden) continue;
      for (const k of elKeysNow(el)) {
        if (k === 'photo') {
          photos.add((el as { src: string }).src);
          photoUses.push({ key: k, page: i, id: el.id });
        } else uses.push({ key: k, page: i, id: el.id });
      }
    }
  });
  if (photos.size > FREE_DESIGN.photos) uses.push(...photoUses);
  const keys = PAID_KEYS.filter((k) => uses.some((u) => u.key === k));
  return { uses, photos: photos.size, pages: doc.pages.length, paid: uses.length > 0, keys };
}

/** Outputs and the feature that unlocks each for a design with paid things in it. */
export const OUTPUT_FEATURE = {
  image: 'image_hd',
  pdf: 'image_hd',
  video: 'video_hd',
  website: 'website_premium',
} as const;
export type DesignOutput = keyof typeof OUTPUT_FEATURE;

/** Plain words for each paid key (editor badge, unlock dialog, API error). */
export const PAID_KEY_LABELS: Record<PaidKey, string> = {
  asset: 'Premium stickers and backgrounds',
  font: 'Premium fonts',
  effect: 'Effects and animations',
  photo: `More than ${FREE_DESIGN.photos} of your own photos`,
  page: `More than ${FREE_DESIGN.pages} pages`,
};
