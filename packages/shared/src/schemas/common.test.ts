import { describe, expect, it } from 'vitest';
import { phoneSchema } from './common.js';

describe('phoneSchema', () => {
  it.each(['9876543210', '98765 43210', '098765 43210', '919876543210', '+91 98765-43210', '+91 098765 43210', '(+91) 98765.43210', '0091 98765 43210'])('reads %s as an Indian mobile', (typed) => {
    expect(phoneSchema.parse(typed)).toBe('+919876543210');
  });

  it('keeps ten-digit numbers that start with 91', () => {
    expect(phoneSchema.parse('9198765432')).toBe('+919198765432');
  });

  it('keeps numbers from other countries', () => {
    expect(phoneSchema.parse('+1 (415) 555-0132')).toBe('+14155550132');
    expect(phoneSchema.parse('0044 7700 900123')).toBe('+447700900123');
  });

  it.each(['', '12345', '98765', 'abc', '1234567890'])('refuses %s', (typed) => {
    expect(phoneSchema.safeParse(typed).success).toBe(false);
  });
});
