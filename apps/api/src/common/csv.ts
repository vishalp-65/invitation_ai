/** Admin exports stop here; beyond that, query the database directly. */
export const EXPORT_LIMIT = 50_000;

/** Spreadsheets run text starting with = + - @ as a formula; a leading quote keeps it text. */
export function csvSafe(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** RFC 4180 field: quoted only when it has to be. */
function csvCell(v: unknown): string {
  if (v == null) return '';
  const s = csvSafe(v instanceof Date ? v.toISOString() : String(v));
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Admin exports: one column per key, machine-readable. */
export function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(','))].join('\r\n') + '\r\n';
}

/** Host downloads, opened in Excel: every cell quoted, with a BOM so Hindi and Tamil names show right. */
export function toExcelCsv(header: string[], rows: unknown[][]): string {
  const quoted = (v: unknown) => `"${csvSafe(String(v ?? '')).replace(/"/g, '""')}"`;
  return '﻿' + [header.join(','), ...rows.map((r) => r.map(quoted).join(','))].join('\n');
}
