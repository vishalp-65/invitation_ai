import { describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { splitPeriods } = await import('./event-insights.service.js');

const row = (day: string, opens: number, people = 0, personal = 0, phone = 0) => ({ day, opens, people, personal, phone });

describe('splitPeriods', () => {
  const rows = [row('2026-03-02', 9, 4), row('2026-03-01', 5, 2, 1, 3), row('2026-02-28', 2, 1, 1, 2), row('2026-02-20', 4, 3)];

  it('gives every day of the period, quiet ones as zero, ending today', () => {
    const { series } = splitPeriods(rows, '2026-03-02', 7, new Date('2026-01-01T00:00:00Z'));
    expect(series.map((d) => d.day)).toEqual(['2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
    expect(series.map((d) => d.opens)).toEqual([0, 0, 0, 0, 2, 5, 9]);
  });

  it('adds up this period and the one before', () => {
    const r = splitPeriods(rows, '2026-03-02', 7, new Date('2026-01-01T00:00:00Z'));
    expect(r.period).toEqual({ opens: 16, people: 7, personalOpens: 2, phoneOpens: 5 });
    expect(r.previous).toEqual({ opens: 4, people: 3 });
  });

  it('does not compare with days before the invitation existed', () => {
    expect(splitPeriods(rows, '2026-03-02', 7, new Date('2026-02-20T00:00:00Z')).previous).toBeNull();
    // 19:00 UTC on the 16th is already the 17th in India: exactly the first day compared with.
    expect(splitPeriods(rows, '2026-03-02', 7, new Date('2026-02-16T19:00:00Z')).previous).not.toBeNull();
  });
});
