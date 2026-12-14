/**
 * The paid things a design can use (zod-free, see bundle-size rules):
 * - `asset`: a premium sticker, frame or background picture;
 * - `font`: a premium font;
 * - `effect`: animations, filters, glow/shadow, gradients, painted masks, curved text, blends;
 * - `photo`: an own photo (the first FREE_DESIGN.photos per design are free);
 * - `page`: a page past FREE_DESIGN.pages.
 */
export const PAID_KEYS = ['asset', 'font', 'effect', 'photo', 'page'] as const;
export type PaidKey = (typeof PAID_KEYS)[number];

/** What a free design may use before an output of it has to be bought. */
export const FREE_DESIGN = {
  /** Own photos (layers + backgrounds) per design. */
  photos: 2,
  /** Pages per design. */
  pages: 2,
} as const;
