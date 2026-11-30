import { describe, expect, it } from 'vitest';
import { looksLikeAudio } from './audio-check.js';

const bytes = (...xs: Array<number | string>) =>
  Uint8Array.from(xs.flatMap((x) => (typeof x === 'string' ? [...x].map((c) => c.charCodeAt(0)) : [x])));

describe('looksLikeAudio', () => {
  it('accepts MP3, M4A, AAC and OGG starts', () => {
    expect(looksLikeAudio(bytes('ID3', 4, 0, 0))).toBe(true);
    expect(looksLikeAudio(bytes(0xff, 0xfb, 0x90, 0x64))).toBe(true); // MPEG frame
    expect(looksLikeAudio(bytes(0xff, 0xf1, 0x50, 0x80))).toBe(true); // ADTS AAC
    expect(looksLikeAudio(bytes(0, 0, 0, 0x20, 'ftypM4A '))).toBe(true);
    expect(looksLikeAudio(bytes('OggS', 0, 2))).toBe(true);
  });
  it('refuses other files', () => {
    expect(looksLikeAudio(bytes('<htm'))).toBe(false);
    expect(looksLikeAudio(bytes(0x89, 'PNG'))).toBe(false);
    expect(looksLikeAudio(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(false); // JPEG
    expect(looksLikeAudio(bytes(1, 2))).toBe(false);
  });
});
