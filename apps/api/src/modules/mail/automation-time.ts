/** Pure date helpers for automations (no env / DB imports, so tests can load them). */

/** Today's date, weekday, day of month and hour in IST. */
export function istNow(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60_000);
  return { date: ist.toISOString().slice(0, 10), weekday: ist.getUTCDay(), monthday: ist.getUTCDate(), hour: ist.getUTCHours() };
}

/** Monday of the IST week containing `date` (YYYY-MM-DD), so a week has one period key. */
export function weekKey(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
