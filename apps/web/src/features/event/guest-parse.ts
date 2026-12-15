import type { GuestInput } from '@cardai/shared';

/* Pure parsers for guest imports (no React), so they are easy to test. */

/** Mobile numbers as people type them: spaces, dashes, a leading 0 or 91. Indian 10-digit → +91. */
export function cleanPhone(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let d = raw.replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = `+${d.slice(2)}`;
  if (!d.startsWith('+')) {
    d = d.replace(/^0+/, '');
    if (/^91[6-9]\d{9}$/.test(d)) d = `+${d}`;
    else if (/^[6-9]\d{9}$/.test(d)) d = `+91${d}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(d) ? d : undefined;
}

/** RFC 4180-ish CSV: quoted cells, doubled quotes, commas / semicolons / tabs. */
export function parseCsv(text: string): string[][] {
  const sep = [',', ';', '\t'].map((s) => [s, (text.split('\n')[0] ?? '').split(s).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

/** Old Android exports write names that are not English as bytes: =E0=A4=B0 → र. */
function decodeQuoted(s: string): string {
  const bytes: number[] = [];
  const raw = new TextEncoder().encode(s);
  for (let i = 0; i < raw.length; i++) {
    const hex = raw[i] === 61 ? /^[0-9A-F]{2}$/i.exec(String.fromCharCode(raw[i + 1] ?? 0, raw[i + 2] ?? 0)) : null;
    bytes.push(hex ? Number.parseInt(hex[0], 16) : raw[i]!);
    if (hex) i += 2;
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** Contacts exported from a phone (Android / iPhone "Share contact" or "Export .vcf"). */
export function parseVcf(text: string): GuestInput[] {
  // Long lines continue on the next one: after a space, or after "=" in quoted-printable text.
  const unfolded = text.replace(/\r?\n[ \t]/g, '').replace(/ENCODING=QUOTED-PRINTABLE[^\r\n]*(?:(?<==)\r?\n[^\r\n]*)*/gi, (all) => all.replace(/=\r?\n/g, ''));
  return unfolded
    .split(/BEGIN:VCARD/i)
    .slice(1)
    .map((card) => {
      const line = (key: string) => card.split(/\r?\n/).find((l) => new RegExp(`^(?:item\\d+\\.)?${key}[;:]`, 'i').test(l));
      const value = (l?: string) => {
        if (!l) return undefined;
        const at = l.indexOf(':');
        const v = l.slice(at + 1).trim();
        // In vCard text a comma, semicolon or backslash is written with a backslash before it.
        return /QUOTED-PRINTABLE/i.test(l.slice(0, at)) ? decodeQuoted(v) : v.replace(/\\([,;\\])/g, '$1');
      };
      const fn = value(line('FN')) || value(line('N'))?.split(';').filter(Boolean).reverse().join(' ');
      return { name: (fn ?? '').slice(0, 100), phone: cleanPhone(value(line('TEL'))), maxPax: 2 };
    })
    .filter((g) => g.name);
}

