/** MP3 (ID3 tag or MPEG frame), MP4/M4A (`ftyp` box), ADTS AAC or Ogg, from a file's first bytes. */
export function looksLikeAudio(b: Uint8Array): boolean {
  if (b.length < 4) return false;
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (ascii(0, 3) === 'ID3' || ascii(0, 4) === 'OggS') return true;
  if (b.length >= 8 && ascii(4, 8) === 'ftyp') return true;
  // MPEG audio frame sync (MP3) or ADTS (AAC): 11–12 set bits.
  return b[0] === 0xff && (b[1]! & 0xe0) === 0xe0;
}
