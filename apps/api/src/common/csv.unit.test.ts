import { describe, expect, it } from 'vitest';
import { csvSafe } from './csv.js';

describe('csvSafe', () => {
  it('turns would-be formulas into text', () => {
    for (const v of ['=HYPERLINK("http://x","y")', '+1+1', '-2', '@SUM(A1)', '\t=1', '\r=1']) expect(csvSafe(v)).toBe(`'${v}`);
  });

  it('leaves ordinary values alone', () => {
    for (const v of ['Priya Sharma', 'राहुल', 'yes', '3', '']) expect(csvSafe(v)).toBe(v);
  });
});
