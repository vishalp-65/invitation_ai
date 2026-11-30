/** Song formats every modern browser plays (MP3, M4A/AAC, OGG). */
export const AUDIO_TYPES = ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg'] as const;
export type AudioType = (typeof AUDIO_TYPES)[number];
export const MAX_AUDIO_MB = 15;

/** File-extension → type. Windows often reports MP3s as `audio/mp3`, `audio/x-mpeg` or nothing at all. */
const BY_EXT: Record<string, AudioType> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg' };
const ALIASES: Record<string, AudioType> = { 'audio/mp3': 'audio/mpeg', 'audio/x-mpeg': 'audio/mpeg', 'audio/mpeg3': 'audio/mpeg', 'audio/x-mp3': 'audio/mpeg', 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'audio/x-aac': 'audio/aac', 'audio/vorbis': 'audio/ogg' };

/**
 * `accept` for audio pickers. Extensions are listed as well as types: a MIME-only list greys out
 * MP3s on Windows machines whose registry maps `.mp3` to a non-standard type.
 */
export const AUDIO_ACCEPT = `${Object.keys(BY_EXT).map((e) => `.${e}`).join(',')},${AUDIO_TYPES.join(',')}`;

/** The standard type for a picked song, or null if it is not a format we play. */
export function audioTypeOf(file: { name: string; type: string }): AudioType | null {
  const t = file.type.toLowerCase();
  if ((AUDIO_TYPES as readonly string[]).includes(t)) return t as AudioType;
  if (ALIASES[t]) return ALIASES[t];
  return BY_EXT[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}
