import type { CSSProperties } from 'react';

/**
 * Scroll reveal for the landing sections, done entirely in CSS (`.reveal` in globals.css): a
 * view-timeline animation fades and lifts the element as it scrolls in. No JavaScript, so the
 * sections can stay server components.
 *
 * - Browsers without scroll-driven animations, reduced-motion users and lite devices see the
 *   content in place, with no animation (never hidden).
 * - Server-safe: plain strings, no 'use client'.
 */
export type RevealDistance = 'none' | 'sm' | 'md' | 'lg';

/** Class names for an element that fades in (and rises by `distance`) as it scrolls into view. */
export function reveal(distance: RevealDistance = 'md'): string {
  return `reveal reveal-${distance}`;
}

/** Staggers items in a row: item `index` starts its reveal a little later in the scroll. */
export function revealStep(index: number): CSSProperties {
  return { ['--reveal-i' as string]: index };
}

/** A bar or rule that grows from the left as it scrolls into view. */
export const revealGrow = 'reveal reveal-grow';
