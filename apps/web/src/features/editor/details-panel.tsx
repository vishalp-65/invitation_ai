'use client';

import { useL } from '@/lib/use-l';
import { getEventType, isoToWall } from '@cardai/shared';
import { useState, type ReactNode } from 'react';
import { controlClass } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/date-picker';
import { TimePicker } from '@/components/ui/time-picker';
import type { PanelProps } from './panel-props';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  );
}
const inputCls = `${controlClass} h-10 px-3 text-[0.95rem]`;

export function DetailsPanel({ event, data, writer }: PanelProps) {
  const L = useL();
  const people = getEventType(event.type).primaryPeople;
  const main = data?.mainFunction ?? 0;
  const fn = event.functions[main];
  const when = fn ? isoToWall(fn.startsAt, event.settings.timezone) : { date: '', time: '' };
  const [names, setNames] = useState<[string, string]>([
    event.content.primaryNames[0] ?? '',
    event.content.primaryNames[1] ?? '',
  ]);
  const [venue, setVenue] = useState(fn?.venueName ?? '');
  const [address, setAddress] = useState(fn?.venueAddress ?? '');
  const saveNames = () => {
    const primaryNames = names
      .slice(0, people)
      .map((n) => n.trim())
      .filter(Boolean);
    if (primaryNames.join('|') !== event.content.primaryNames.join('|'))
      writer.setContent({ ...event.content, primaryNames });
  };
  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-sm text-ink-soft">
        {L(
          'These details appear on your card, video and website. Change them here or tap the text on the card.',
        )}
      </p>
      {people > 0 && (
        <Field label={people === 2 ? L('First name') : L('Name')}>
          <input
            className={inputCls}
            value={names[0]}
            onChange={(e) => setNames([e.target.value, names[1]])}
            onBlur={saveNames}
          />
        </Field>
      )}
      {people === 2 && (
        <Field label={L('Second name')}>
          <input
            className={inputCls}
            value={names[1]}
            onChange={(e) => setNames([names[0], e.target.value])}
            onBlur={saveNames}
          />
        </Field>
      )}
      {fn && (
        <>
          <div className="grid grid-cols-[1.4fr_1fr] gap-3">
            <Field label={L('{name} date', { name: fn.name })}>
              <DatePicker
                value={when.date}
                onChange={(v) => v && writer.setFunctionDate(main, v, when.time)}
              />
            </Field>
            <Field label={L('Time')}>
              <TimePicker
                value={when.time}
                onChange={(v) => v && writer.setFunctionDate(main, when.date, v)}
              />
            </Field>
          </div>
          <Field label={L('Venue')}>
            <input
              className={inputCls}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              onBlur={() =>
                venue.trim() &&
                venue !== fn.venueName &&
                writer.setFunction(main, { venueName: venue.trim() })
              }
            />
          </Field>
          <Field label={L('Address')}>
            <input
              className={inputCls}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onBlur={() =>
                address !== (fn.venueAddress ?? '') &&
                writer.setFunction(main, { venueAddress: address.trim() || undefined })
              }
            />
          </Field>
        </>
      )}
      <a
        href={`/dashboard/events/${event.id}?tab=edit`}
        className="text-sm font-medium underline underline-offset-4 touch:py-2.5"
      >
        {L('All functions, family names and wording')}
      </a>
    </div>
  );
}
