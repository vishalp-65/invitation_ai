/**
 * AI photo styles: the host's own photo repainted by the image model (same people, new look).
 * Every style uses the invitation's AI allowance, then pack credits (same as the watercolour
 * painting). `demo` is the plain-filter hint the editor uses to show roughly what to expect on
 * the host's own photo before spending a credit; it is never the AI result itself.
 */
export const AI_PHOTO_STYLE_IDS = ['watercolour', 'oil', 'sketch', 'miniature', 'madhubani', 'cartoon', 'vintage', 'retouch'] as const;
export type AiPhotoStyle = (typeof AI_PHOTO_STYLE_IDS)[number];

export interface AiPhotoStyleInfo {
  id: AiPhotoStyle;
  label: string;
  blurb: string;
  /** CSS filter used for the "what to expect" thumbnail. */
  demo: string;
}

export const AI_PHOTO_STYLES: readonly AiPhotoStyleInfo[] = [
  { id: 'watercolour', label: 'Watercolour', blurb: 'Soft washes on cream paper', demo: 'saturate(0.8) contrast(0.85) brightness(1.12) blur(0.6px)' },
  { id: 'oil', label: 'Oil painting', blurb: 'Rich brushwork, gallery light', demo: 'saturate(1.35) contrast(1.15) sepia(0.15)' },
  { id: 'sketch', label: 'Pencil sketch', blurb: 'Hand-drawn graphite lines', demo: 'grayscale(1) contrast(1.6) brightness(1.2)' },
  { id: 'miniature', label: 'Royal miniature', blurb: 'Rajasthani court painting', demo: 'sepia(0.45) saturate(1.5) contrast(1.1)' },
  { id: 'madhubani', label: 'Madhubani', blurb: 'Folk art, bold outlines', demo: 'saturate(2) contrast(1.4) hue-rotate(-10deg)' },
  { id: 'cartoon', label: '3D cartoon', blurb: 'Cute animated characters', demo: 'saturate(1.6) contrast(1.2) brightness(1.08)' },
  { id: 'vintage', label: 'Vintage studio', blurb: 'Old studio portrait, film grain', demo: 'sepia(0.7) contrast(0.95) brightness(1.05)' },
  { id: 'retouch', label: 'Studio retouch', blurb: 'Clean light, natural skin, same photo', demo: 'brightness(1.08) contrast(1.05) saturate(1.1)' },
];

export const aiPhotoStyle = (id: string | undefined): AiPhotoStyleInfo => AI_PHOTO_STYLES.find((s) => s.id === id) ?? AI_PHOTO_STYLES[0]!;
