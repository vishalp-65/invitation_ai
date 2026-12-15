import { sql, type Database } from '@cardai/db';
import type { EventInsightsDto, InsightDays } from '@cardai/shared';
import { Inject, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.decorators.js';
import { DB } from '../../infra/infra.module.js';
import { EventsService } from './events.service.js';

interface Totals extends Record<string, unknown> {
  invited: number;
  sent: number;
  opened: number;
  replied: number;
  yes: number;
  maybe: number;
  no: number;
  headcount: number;
  wishes: number;
  today: string;
}
interface Day extends Record<string, unknown> {
  day: string;
  opens: number;
  personal: number;
  phone: number;
  people: number;
}
interface Recent extends Record<string, unknown> {
  id: string;
  name: string;
  at: string | Date;
  opens: number;
  best: number | null;
}

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
/** The calendar day in India, the same clock the daily numbers are kept in. */
const indiaDay = (at: Date) => new Date(at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const REPLY = { 3: 'yes', 2: 'maybe', 1: 'no' } as const;

/**
 * Fills the quiet days in and splits the rows into this period and the one before it.
 * `rows` may hold up to twice `days` of history; `today` is the India date they were read on.
 */
export function splitPeriods(rows: Day[], today: string, days: number, createdAt: Date) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const of = (from: number) =>
    Array.from({ length: days }, (_, i) => {
      const day = addDays(today, from + i);
      const r = byDay.get(day);
      return { day, opens: Number(r?.opens ?? 0), people: Number(r?.people ?? 0), personal: Number(r?.personal ?? 0), phone: Number(r?.phone ?? 0) };
    });
  const sum = (list: ReturnType<typeof of>, k: 'opens' | 'people' | 'personal' | 'phone') => list.reduce((n, d) => n + d[k], 0);
  const now = of(1 - days);
  const before = of(1 - 2 * days);
  return {
    period: { opens: sum(now, 'opens'), people: sum(now, 'people'), personalOpens: sum(now, 'personal'), phoneOpens: sum(now, 'phone') },
    // Comparing with days before the invitation existed would always read as growth.
    previous: indiaDay(createdAt) <= before[0]!.day ? { opens: sum(before, 'opens'), people: sum(before, 'people') } : null,
    series: now.map(({ day, opens, people }) => ({ day, opens, people })),
  };
}

/** The host's own numbers for one invitation: who opened it, who replied, and when. */
@Injectable()
export class EventInsightsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly events: EventsService,
  ) {}

  async forEvent(user: AuthUser, eventId: string, days: InsightDays): Promise<EventInsightsDto> {
    const event = await this.events.getOwned(user, eventId, 'view');
    const from = sql`((now() at time zone 'Asia/Kolkata')::date - ${days * 2 - 1}::int)`;
    /** One row per person who answered: their best answer over all functions (3 yes, 2 maybe, 1 no). */
    const people = sql`
      select (array_agg(rs.guest_id) filter (where rs.guest_id is not null))[1] as guest_id,
        max(case rs.status when 'yes' then 3 when 'maybe' then 2 else 1 end) as best,
        max(case when rs.status = 'yes' then rs.headcount end) as pax
      from rsvps rs where rs.event_id = ${eventId}
      group by coalesce(rs.guest_id::text, rs.phone, lower(rs.name))`;
    const [totals, daily, recent] = await Promise.all([
      this.db.execute<Totals>(sql`
        with p as (${people})
        select g.*, r.*,
          (select count(*) from site_wishes w where w.event_id = ${eventId} and not w.hidden)::int as wishes,
          ((now() at time zone 'Asia/Kolkata')::date)::text as today
        from (
          select count(*)::int as invited,
            (count(*) filter (where invited_at is not null))::int as sent,
            (count(*) filter (where first_viewed_at is not null))::int as opened,
            (count(*) filter (where exists (select 1 from rsvps rs where rs.guest_id = guests.id)))::int as replied
          from guests where event_id = ${eventId}
        ) g, (
          select (count(*) filter (where best = 3))::int as yes, (count(*) filter (where best = 2))::int as maybe,
            (count(*) filter (where best = 1))::int as no, coalesce(sum(pax) filter (where best = 3), 0)::int as headcount
          from p
        ) r`),
      this.db.execute<Day>(sql`
        select coalesce(o.day, v.day)::text as day, coalesce(o.views, 0)::int as opens, coalesce(o.guest_views, 0)::int as personal,
          coalesce(o.mobile_views, 0)::int as phone, coalesce(v.people, 0)::int as people
        from (select day, views, guest_views, mobile_views from invitation_daily where event_id = ${eventId} and day >= ${from}) o
        full join (
          select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as people
          from site_visitors where event_id = ${eventId} and (created_at at time zone 'Asia/Kolkata')::date >= ${from}
          group by 1
        ) v on v.day = o.day`),
      this.db.execute<Recent>(sql`
        with p as (${people})
        select g.id, g.name, g.last_viewed_at as at, g.view_count::int as opens, p.best
        from guests g left join p on p.guest_id = g.id
        where g.event_id = ${eventId} and g.last_viewed_at is not null
        order by g.last_viewed_at desc limit 6`),
    ]);
    const t = totals.rows[0]!;
    return {
      days,
      allTime: { opens: event.viewCount, people: event.visitorCount },
      ...splitPeriods(daily.rows, t.today, days, event.createdAt),
      guests: { invited: t.invited, sent: t.sent, opened: t.opened, replied: t.replied },
      replies: { yes: t.yes, maybe: t.maybe, no: t.no, headcount: t.headcount },
      wishes: t.wishes,
      recent: recent.rows.map((g) => ({
        id: g.id,
        name: g.name,
        at: new Date(g.at).toISOString(),
        opens: g.opens,
        reply: g.best ? REPLY[g.best as 1 | 2 | 3] : null,
      })),
    };
  }
}
