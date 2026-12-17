import type { SiteDesign, SiteDoc, Theme } from '@cardai/shared';
import type { CSSProperties } from 'react';

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Dark or light ink, whichever reads better on this colour. */
export function readableOn(bg: string): string {
  return contrast('#24170F', bg) > contrast('#FFF8EE', bg) ? '#24170F' : '#FFF8EE';
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `#${ca.map((v, i) => Math.round(v + (cb[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** The colour itself when it reads well enough on `bg`, else the nearest shade of it that does. */
function legible(color: string, bg: string, min: number): string {
  const end = luminance(bg) > 0.18 ? '#000000' : '#FFFFFF';
  for (let t = 0; t < 1; t += 0.05) {
    const c = mix(color, end, t);
    if (contrast(c, bg) >= min) return c;
  }
  return end;
}

/** Quieter text: the ink moved up to 35% towards its background, less when that would be too faint. */
const mutedInk = (ink: string, bg: string) => legible(mix(ink, bg, 0.35), bg, 4.5);

/** Headings are large, so 3:1 is enough. */
const HEADING = 3;

/** An error message: red on light, pale red on dark. */
const errorInk = (bg: string) => legible(luminance(bg) > 0.18 ? '#B3261E' : '#FFB4A8', bg, 4.5);

const DARK = '#07060D';
const DARK_TEXT = '#FBF3E4';
const DARK_MUTED = '#CFC3B0';
const darkSurface = (primary: string) => mix(primary, DARK, 0.6);

/** The accent inside cards (`.inv-card`), which have their own colour on every section. */
const cardVars = (primary: string) => ({
  '--inv-card-primary': primary,
  '--inv-card-on-primary': readableOn(primary),
  '--inv-card-a28': rgba(primary, 0.28),
  '--inv-card-a16': rgba(primary, 0.16),
});

/** CSS variables for the page: template palette + the host's overrides + optional dark look. */
export function siteVars(theme: Theme, look: SiteDoc['look'], fonts: { display: string; body: string }, design: SiteDesign | null = null, latin = true): CSSProperties {
  const p = design
    ? { ...design.palette, backgroundAlt: design.bands[1]?.bg ?? mix(design.palette.background, design.palette.primary, 0.06), muted: mutedInk(design.palette.text, design.palette.background) }
    : theme.palette;
  let primary = look.primary ?? p.primary;
  const accent = look.accent ?? p.accent;
  let bg = look.background ?? p.background;
  let bgAlt = p.backgroundAlt;
  let surface = p.surface;
  let text = p.text;
  let muted = p.muted;
  // Design fonts are Latin-only; other scripts keep their language fonts.
  const display = design && latin ? design.fonts.serif : fonts.display;
  const body = design && latin ? design.fonts.body : fonts.body;
  const script = design && latin ? design.fonts.script : fonts.display;
  if (look.dark) {
    bg = mix(primary, DARK, 0.82);
    bgAlt = mix(primary, DARK, 0.7);
    surface = darkSurface(primary);
    text = DARK_TEXT;
    muted = DARK_MUTED;
    // Painted designs keep their colour here: it is for the cover, whose art stays as painted.
    // Their sections get the lighter shade from `bandVars`.
    if (!design || design.layout) primary = legible(primary, surface, 4.5);
  } else if (look.background) {
    bgAlt = mix(bg, primary, 0.08);
    text = readableOn(bg);
    muted = mutedInk(text, bg);
  }
  return {
    ...cardVars(legible(primary, surface, look.dark ? 4.5 : HEADING)),
    '--inv-bg': bg,
    '--inv-bg-a60': rgba(bg, 0.6),
    '--inv-bg-a75': rgba(bg, 0.75),
    '--inv-bg-a90': rgba(bg, 0.9),
    '--inv-bg-alt': bgAlt,
    '--inv-surface': surface,
    '--inv-on-surface': readableOn(surface),
    '--inv-error': errorInk(surface),
    '--inv-error-page': errorInk(bg),
    '--inv-primary': primary,
    // Precomputed shades: `color-mix()` is missing on older Android WebViews.
    '--inv-primary-deep': mix(primary, '#000000', 0.2),
    '--inv-primary-a28': rgba(primary, 0.28),
    '--inv-primary-a16': rgba(primary, 0.16),
    '--inv-on-primary': readableOn(primary),
    '--inv-accent': accent,
    '--inv-text': text,
    '--inv-muted': muted,
    '--inv-display': `"${display}", serif`,
    '--inv-script': `"${script}", "${display}", serif`,
    '--inv-body': `"${body}", ${design ? 'serif' : 'sans-serif'}`,
  } as CSSProperties;
}

export function googleFontsHref(families: string[]): string {
  const uniq = [...new Set(families)];
  // Some display families ship a single weight; asking for 600/700 would 400 the request.
  const single = new Set(['Great Vibes', 'Pinyon Script', 'Italianno', 'Parisienne', 'Allura', 'Tenor Sans', 'Marcellus', 'Monsieur La Doulaise', 'Alex Brush', 'Ms Madi', 'Mea Culpa', 'Ephesis', 'Mrs Saint Delafield', 'Questrial', 'Didact Gothic', 'Forum', 'Imperial Script', 'Italiana', 'Press Start 2P', 'Abril Fatface', 'Bebas Neue', 'Special Elite', 'DM Serif Display']);
  return `https://fonts.googleapis.com/css2?${uniq.map((f) => `family=${f.replace(/ /g, '+')}${single.has(f) ? '' : ':wght@400;600;700'}`).join('&')}&display=swap`;
}

/**
 * Section band colours for a design (text + headings recoloured per band). In the dark look a light
 * band becomes a dark shade of its own colour; the dark cards are made from the
 * page's own accent.
 */
export function bandVars(painted: { bg: string; ink: string; primary: string }, page: { primary: string; surface: string; dark: boolean }, index: number): CSSProperties {
  const band = { ...painted };
  if (page.dark && luminance(band.bg) > 0.1) {
    band.bg = mix(page.primary, DARK, index % 2 ? 0.74 : 0.84);
    band.ink = DARK_TEXT;
  }
  const surface = page.dark ? darkSurface(page.primary) : page.surface;
  const min = page.dark ? 4.5 : HEADING;
  // A pale accent made for a dark band would vanish on a light card: cards fall back to the page's.
  const card = contrast(band.primary, surface) >= min ? band.primary : legible(page.primary, surface, min);
  band.ink = legible(band.ink, band.bg, 4.5);
  band.primary = legible(band.primary, band.bg, min);
  return {
    ...cardVars(card),
    '--inv-bg': band.bg,
    '--inv-bg-alt': band.bg,
    '--inv-bg-a60': rgba(band.bg, 0.6),
    '--inv-bg-a75': rgba(band.bg, 0.75),
    '--inv-bg-a90': rgba(band.bg, 0.9),
    '--inv-text': band.ink,
    '--inv-muted': mutedInk(band.ink, band.bg),
    '--inv-error-page': errorInk(band.bg),
    '--inv-primary': band.primary,
    '--inv-primary-deep': mix(band.primary, '#000000', 0.2),
    '--inv-primary-a28': rgba(band.primary, 0.28),
    '--inv-primary-a16': rgba(band.primary, 0.16),
    '--inv-on-primary': readableOn(band.primary),
    background: band.bg,
    color: band.ink,
  } as CSSProperties;
}
