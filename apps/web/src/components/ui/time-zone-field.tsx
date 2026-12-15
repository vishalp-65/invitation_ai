'use client';

import { DEFAULT_TIME_ZONE, TIME_ZONES, type TimeZoneOption } from '@cardai/shared';
import { Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Select } from './select';

/** Country names in the reader's language (the code itself where the browser has no names). */
function useCountryName(): (code: string) => string {
  const locale = useLocale();
  return useMemo(() => {
    const names = new Intl.DisplayNames([locale, 'en'], { type: 'region' });
    return (code) => names.of(code) ?? code;
  }, [locale]);
}

/**
 * The event's time zone as one quiet line under the dates ("Time zone: India · Change"). The list
 * opens only on Change, so hosts in India have nothing to fill in. Changing it never touches the
 * typed times: the parent converts them with the new zone when it saves.
 */
export function TimeZoneField({ value = DEFAULT_TIME_ZONE, onChange }: { value?: string; onChange: (timeZone: string) => void }) {
  const t = useTranslations('timeZone');
  const country = useCountryName();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /** Change opens the list straight away, and focus moves to it (the button is gone). */
  const change = () => {
    flushSync(() => setOpen(true));
    const select = root.current?.querySelector('button');
    select?.focus();
    select?.click();
  };

  const { singles, groups } = useMemo(() => {
    const groups = new Map<string, TimeZoneOption[]>();
    const singles: TimeZoneOption[] = [];
    for (const z of TIME_ZONES) {
      if (z.id === DEFAULT_TIME_ZONE) continue; // first, on its own
      if (!z.places) singles.push(z);
      else groups.set(z.country, [...(groups.get(z.country) ?? []), z]);
    }
    singles.sort((a, b) => country(a.country).localeCompare(country(b.country)));
    return { singles, groups: [...groups] };
  }, [country]);

  const current = TIME_ZONES.find((z) => z.id === value);
  const name = !current ? value : current.places ? `${country(current.country)}, ${current.places}` : country(current.country);

  return (
    <div ref={root} className="flex flex-col gap-1.5 text-sm text-ink-soft">
      {open ? (
        <Select className="h-11 text-ink sm:max-w-sm" aria-label={t('label')} value={value} onChange={(e) => onChange(e.target.value)}>
          {!current && <option value={value}>{value}</option>}
          <option value={DEFAULT_TIME_ZONE}>{country('IN')}</option>
          {groups.map(([code, zones]) => (
            <optgroup key={code} label={country(code)}>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.places}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label={t('others')}>
            {singles.map((z) => (
              <option key={z.id} value={z.id}>
                {country(z.country)}
              </option>
            ))}
          </optgroup>
        </Select>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Globe className="size-4 shrink-0" aria-hidden />
          <span>
            {t('label')}: <span className="text-ink">{name}</span>
          </span>
          <button type="button" onClick={change} aria-label={`${t('change')}: ${t('label')}`} className="hit relative underline underline-offset-4 hover:text-ink">
            {t('change')}
          </button>
        </p>
      )}
      {(open || value !== DEFAULT_TIME_ZONE) && <p>{t('hint')}</p>}
    </div>
  );
}
