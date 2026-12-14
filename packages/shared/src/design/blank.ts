/**
 * Starting points for designs made from scratch: an empty page of a chosen size, and the
 * built-in backgrounds offered in the editor. Zod-free (see bundle-size rules).
 */
import { artSrc, type ArtId } from '../art/library.js';
import { BLANK_TEMPLATE_ID, type DesignSize } from './constants.js';
import { backgroundPaidKeys } from './paid.js';
import type { DesignDoc, PageBackground } from './schema.js';

export interface BackgroundPreset {
  id: string;
  label: string;
  bg: PageBackground;
  /** Uses something paid (premium picture or gradient). */
  premium: boolean;
}

const plain = (color: string): PageBackground => ({ color, gradient: 'none', pattern: 'none', patternOpacity: 0.16 });

const paper = (id: ArtId, color: string): PageBackground => ({ ...plain(color), image: artSrc(id), imageOpacity: 1 });

const RAW: Array<Omit<BackgroundPreset, 'premium'>> = [
  { id: 'ivory', label: 'Ivory', bg: plain('#FBF6EC') },
  { id: 'white', label: 'White', bg: plain('#FFFFFF') },
  { id: 'blush', label: 'Blush', bg: plain('#F6E3DF') },
  { id: 'sage', label: 'Sage', bg: plain('#E3EADB') },
  { id: 'sindoor', label: 'Sindoor', bg: plain('#8E1B1B') },
  { id: 'emerald', label: 'Emerald', bg: plain('#0F4D3A') },
  { id: 'midnight', label: 'Midnight', bg: plain('#141B34') },
  { id: 'mandala-gold', label: 'Gold mandala', bg: { ...plain('#7A1F2B'), pattern: 'mandala', patternColor: '#E2B65C', patternOpacity: 0.18 } },
  { id: 'paper-cream', label: 'Cream paper', bg: paper('paper-cream', '#F6EEDC') },
  { id: 'paper-linen', label: 'Linen', bg: paper('paper-linen', '#EFE8DA') },
  { id: 'paper-white', label: 'Cotton paper', bg: paper('paper-white', '#FAFAF7') },
  { id: 'paper-mint', label: 'Mint paper', bg: paper('paper-mint', '#E4EFE6') },
  { id: 'paper-saffron', label: 'Saffron paper', bg: paper('paper-saffron', '#F6DDB0') },
  { id: 'glow-rose', label: 'Rose glow', bg: { ...plain('#FCE9E4'), color2: '#E9B2A6', gradient: 'radial' } },
  { id: 'glow-royal', label: 'Royal glow', bg: { ...plain('#4A1430'), color2: '#1E0712', gradient: 'radial' } },
  { id: 'sunset', label: 'Sunset', bg: { ...plain('#F7C873'), color2: '#D9534F', gradient: 'linear', angle: 180 } },
  { id: 'sky-wash', label: 'Sky wash', bg: paper('sky-wash', '#DCEAF5') },
  { id: 'maroon-velvet', label: 'Maroon velvet', bg: paper('maroon-velvet', '#5A1020') },
  { id: 'teal-wall', label: 'Teal wall', bg: paper('teal-wall', '#1E5A5A') },
  { id: 'night-navy', label: 'Night sky', bg: paper('night-navy', '#101A33') },
];

export const BACKGROUND_PRESETS: BackgroundPreset[] = RAW.map((p) => ({ ...p, premium: backgroundPaidKeys(p.bg).some((k) => k !== 'photo') }));

/** A new empty design of the given size: one page, the ivory background. */
export function blankDesign(size: DesignSize = 'portrait', bg: PageBackground = plain('#FBF6EC')): DesignDoc {
  return { v: 1, templateId: BLANK_TEMPLATE_ID, size, pages: [{ id: 'p1', bg, elements: [] }] };
}
