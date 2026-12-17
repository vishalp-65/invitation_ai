/**
 * Real words from real hosts, shown on the landing page. The section stays hidden while this list
 * is empty.
 *
 * Only add a quote when:
 * - a real customer said or wrote it (WhatsApp message, email, review, call notes they approved);
 * - they agreed to it being shown, with the name and place exactly as they want them;
 * - it is their words, lightly trimmed at most (no rewriting into marketing copy).
 * Made-up or "demo" testimonials presented as real are misleading under India's consumer rules
 * (CCPA guidelines, BIS IS 19000:2022 on online reviews), so none are kept here.
 *
 * No review schema is emitted for these: Google ignores self-published reviews of the site itself.
 */
export interface Testimonial {
  /** Their words. Hindi or another script is fine; set `lang`. */
  quote: string;
  /** As they agreed to be named, e.g. "Pooja S." */
  name: string;
  /** City or town, e.g. "Indore". */
  place: string;
  /** What they made, e.g. "Wedding card + website". */
  made: string;
  /** Language code of the quote when it isn't English. */
  lang?: string;
  /** Optional /showcase/<id>.jpg of the design they used. */
  design?: string;
}

export const TESTIMONIALS: Testimonial[] = [];
