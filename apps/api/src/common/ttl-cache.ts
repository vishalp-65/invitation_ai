/**
 * One value kept in memory for a short time: for data every request reads and only an admin changes
 * (flags, prices, templates, music).
 *
 * - A burst of requests after the value expires runs `load` once; everyone waits for that one.
 * - `clear()` during a load makes that load's result unkept: it may predate the change.
 * - A failed load is never kept.
 */
export class TtlCache<T> {
  private kept: { at: number; value: T } | null = null;
  private loading: Promise<T> | null = null;

  constructor(
    private readonly ttlMs: number,
    private readonly load: () => Promise<T>,
  ) {}

  async get(): Promise<T> {
    if (this.kept && Date.now() - this.kept.at < this.ttlMs) return this.kept.value;
    if (this.loading) return this.loading;
    const run: Promise<T> = this.load().then(
      (value) => {
        // No longer the current load = cleared meanwhile: good for those waiting, not to keep.
        if (this.loading === run) {
          this.kept = { at: Date.now(), value };
          this.loading = null;
        }
        return value;
      },
      (err: unknown) => {
        if (this.loading === run) this.loading = null;
        throw err;
      },
    );
    this.loading = run;
    return run;
  }

  /** The last value, even when expired (a fallback while the source is down). */
  last(): T | null {
    return this.kept?.value ?? null;
  }

  clear() {
    this.kept = null;
    this.loading = null;
  }
}
