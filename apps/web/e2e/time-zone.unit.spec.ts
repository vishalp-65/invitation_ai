import type { EventDto } from '@cardai/shared';
import { expect, test } from '@playwright/test';
import { detailsKey, useDraft } from '../src/features/create/draft-store';
import { longDate } from '../src/features/dashboard/event-summary';

const NY = 'America/New_York';
const eventIn = (timezone: string) =>
  ({
    id: 'e1', title: 'T', type: 'wedding', language: 'en', community: null, templateId: 'x',
    content: { primaryNames: ['A', 'B'] },
    settings: { timezone },
    functions: [{ id: 'f1', name: 'Wedding', startsAt: '2026-12-20T23:30:00.000Z', venueName: 'Edison, NJ' }],
  }) as unknown as EventDto;

test.describe('event time zone', () => {
  test('a saved event comes back with the time that was typed, in its own zone', () => {
    useDraft.getState().fromEvent(eventIn(NY));
    const d = useDraft.getState();
    expect(d.timezone).toBe(NY);
    expect(d.functions[0]).toMatchObject({ date: '2026-12-20', time: '18:30' });
  });

  test('starting over goes back to India', () => {
    useDraft.getState().set({ timezone: NY });
    useDraft.getState().reset();
    expect(useDraft.getState().timezone).toBeUndefined();
  });

  test('another zone is another invitation; India keeps the keys saved before zones existed', () => {
    const d = { type: 'wedding' as const, names: ['A', 'B'] as [string, string], functions: [] };
    expect(detailsKey({ ...d, timezone: 'Asia/Kolkata' })).toBe(JSON.stringify(['wedding', ['A', 'B'], []]));
    expect(detailsKey({ ...d, timezone: NY })).not.toBe(detailsKey(d));
  });

  test('the dashboard names the day where the event is', () => {
    expect(longDate('2026-12-20T23:30:00.000Z', 'en', NY)).toContain('20 Dec');
    expect(longDate('2026-12-20T23:30:00.000Z', 'en')).toContain('21 Dec');
    // In the host’s language, with the digits the rest of the page uses.
    expect(longDate('2026-12-20T23:30:00.000Z', 'hi')).toContain('21 दिस');
    expect(longDate('2026-12-20T23:30:00.000Z', 'mr')).toContain('21');
  });
});
