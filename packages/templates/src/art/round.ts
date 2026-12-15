/**
 * Rounds a computed SVG number to 3 decimals. `Math.sin`/`Math.cos` can differ in the last digit
 * between the server and a phone, which makes React report (and leave) mismatched attributes.
 */
export const r3 = (n: number) => Math.round(n * 1000) / 1000;
