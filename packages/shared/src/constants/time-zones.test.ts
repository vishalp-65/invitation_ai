import { describe, expect, it } from 'vitest';
import { designDataFrom } from '../design/bindings.js';
import { eventContentSchema, eventSettingsPatchSchema, eventSettingsSchema } from '../schemas/events.js';
import { DEFAULT_TIME_ZONE, isoToWall, isTimeZone, TIME_ZONES, wallDaysUntil, wallToIso } from './time-zones.js';

const utc = (iso: string) => new Date(iso).toISOString();
const NY = 'America/New_York';

describe('wallToIso', () => {
  it('writes India times exactly as before', () => {
    expect(wallToIso('2026-12-14', '19:00', DEFAULT_TIME_ZONE)).toBe('2026-12-14T19:00:00+05:30');
  });
  it('falls back to 6 pm when no time was picked', () => {
    expect(wallToIso('2026-12-14', '', DEFAULT_TIME_ZONE)).toBe('2026-12-14T18:00:00+05:30');
  });
  it('uses the offset of that day, so daylight saving is right', () => {
    expect(wallToIso('2026-12-20', '18:30', NY)).toBe('2026-12-20T18:30:00-05:00');
    expect(wallToIso('2026-07-20', '18:30', NY)).toBe('2026-07-20T18:30:00-04:00');
    expect(wallToIso('2026-12-20', '18:30', 'Australia/Sydney')).toBe('2026-12-20T18:30:00+11:00');
    expect(wallToIso('2026-07-20', '18:30', 'Europe/London')).toBe('2026-07-20T18:30:00+01:00');
    expect(wallToIso('2026-12-20', '18:30', 'Europe/London')).toBe('2026-12-20T18:30:00+00:00');
  });
  it('is right on the day the clocks change', () => {
    // US clocks go forward at 2 am on 8 March 2026 and back at 2 am on 1 November 2026.
    expect(wallToIso('2026-03-08', '01:30', NY)).toBe('2026-03-08T01:30:00-05:00');
    expect(wallToIso('2026-03-08', '11:00', NY)).toBe('2026-03-08T11:00:00-04:00');
    expect(wallToIso('2026-11-01', '18:30', NY)).toBe('2026-11-01T18:30:00-05:00');
  });
  it('takes the first of a repeated hour, and the hour after a skipped one', () => {
    expect(utc(wallToIso('2026-11-01', '01:30', NY))).toBe('2026-11-01T05:30:00.000Z');
    expect(isoToWall(wallToIso('2026-03-08', '02:30', NY), NY)).toEqual({ date: '2026-03-08', time: '03:30' });
  });
  it('gives an invalid date, not an error, while the date is empty', () => {
    expect(Date.parse(wallToIso('', '19:00', NY))).toBeNaN();
  });
});

describe('isoToWall', () => {
  it('gives back what was typed, in every listed zone, summer and winter', () => {
    for (const { id } of TIME_ZONES)
      for (const date of ['2026-01-15', '2026-07-15', '2026-12-31'])
        for (const time of ['00:00', '06:15', '18:30', '23:59']) expect(isoToWall(wallToIso(date, time, id), id), `${id} ${date} ${time}`).toEqual({ date, time });
  });
  it('reads a UTC time (as the API sends it) in the zone', () => {
    expect(isoToWall('2026-12-20T23:30:00.000Z', NY)).toEqual({ date: '2026-12-20', time: '18:30' });
    expect(isoToWall('2026-12-20T23:30:00.000Z', DEFAULT_TIME_ZONE)).toEqual({ date: '2026-12-21', time: '05:00' });
  });
});

describe('changing the zone', () => {
  it('keeps the typed time and moves the instant', () => {
    const typed = isoToWall('2026-12-20T13:00:00.000Z', DEFAULT_TIME_ZONE);
    expect(typed).toEqual({ date: '2026-12-20', time: '18:30' });
    expect(wallToIso(typed.date, typed.time, NY)).toBe('2026-12-20T18:30:00-05:00');
  });
});

describe('wallDaysUntil', () => {
  it('counts calendar days where the event is', () => {
    const at = '2026-12-20T23:30:00.000Z'; // 6:30 pm in New York on the 20th, already the 21st in India
    const now = new Date('2026-12-20T15:00:00Z');
    expect(wallDaysUntil(at, NY, now)).toBe(0);
    expect(wallDaysUntil(at, DEFAULT_TIME_ZONE, now)).toBe(1);
    expect(wallDaysUntil(at, NY, new Date('2026-12-22T15:00:00Z'))).toBe(-2);
  });
});

describe('time zone setting', () => {
  it('defaults to India and refuses a zone that does not exist', () => {
    expect(eventSettingsSchema.parse({}).timezone).toBe('Asia/Kolkata');
    expect(eventSettingsPatchSchema.safeParse({ timezone: NY }).success).toBe(true);
    expect(eventSettingsPatchSchema.safeParse({ timezone: 'Mars/Base' }).success).toBe(false);
    expect(eventSettingsSchema.safeParse({ timezone: '' }).success).toBe(false);
  });
  it('lists only real zones, once each, India first', () => {
    expect(TIME_ZONES[0]!.id).toBe(DEFAULT_TIME_ZONE);
    expect(TIME_ZONES.filter((z) => !isTimeZone(z.id))).toEqual([]);
    expect(new Set(TIME_ZONES.map((z) => z.id)).size).toBe(TIME_ZONES.length);
  });
  it('the card shows the typed time in the chosen zone', () => {
    const data = designDataFrom({
      content: eventContentSchema.parse({ headline: 'Wedding' }),
      functions: [{ name: 'Wedding', startsAt: wallToIso('2026-12-20', '18:30', NY), venueName: 'Edison, NJ' }],
      language: 'en',
      eventType: 'wedding',
      timezone: NY,
    });
    expect(JSON.stringify(data.functions[0])).toMatch(/6:30/);
  });
});
