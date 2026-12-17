/** Shared look for every text control (studio theme): 8px corners on the card surface; the border darkens on hover and doubles on focus. */
/** Colours/border/states only, no size or padding, so call sites can size it without class conflicts. */
export const controlClass =
  'rounded-[var(--radius-field)] border border-ink/20 bg-surface text-ink transition-[color,border-color,box-shadow] duration-150 placeholder:text-ink-soft/70 hover:border-ink/45 focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none focus-visible:outline-none disabled:opacity-60 aria-[invalid=true]:border-sindoor aria-[invalid=true]:focus:ring-sindoor';
