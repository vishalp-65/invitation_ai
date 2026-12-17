'use client';

import {
  ceremonyPack,
  ceremonyStart,
  ceremonyText,
  DEFAULT_TIME_ZONE,
  findCeremony,
  functionIcon,
  isoToWall,
  wallToIso,
  type Ceremony,
  type EventContent,
  type EventDto,
  type EventFunctionInput,
  type UpdateEventInput,
} from '@cardai/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { DatePicker, todayYmd } from '@/components/ui/date-picker';
import { TimePicker } from '@/components/ui/time-picker';
import { TimeZoneField } from '@/components/ui/time-zone-field';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/hooks';

interface FnDraft {
  key: string;
  id?: string;
  name: string;
  date: string;
  time: string;
  venueName: string;
  venueAddress: string;
  dressCode: string;
  notes: string;
  mapUrl?: string;
  endsAt?: string;
}

const ICON_EMOJI: Record<string, string> = {
  haldi: '🟡',
  mehendi: '🌿',
  sangeet: '🎶',
  baraat: '🐎',
  wedding: '🛕',
  pheras: '🔥',
  reception: '🥂',
  rings: '💍',
  puja: '🪔',
  nikah: '🌙',
  cake: '🎂',
  dinner: '🍽️',
  flower: '🌸',
};

const lines = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

function fromEvent(e: EventDto): FnDraft[] {
  return e.functions.map((f) => {
    const { date, time } = isoToWall(f.startsAt, e.settings.timezone);
    return {
      key: f.id,
      id: f.id,
      name: f.name,
      date,
      time,
      venueName: f.venueName,
      venueAddress: f.venueAddress ?? '',
      dressCode: f.dressCode ?? '',
      notes: f.notes ?? '',
      mapUrl: f.mapUrl,
      endsAt: f.endsAt,
    };
  });
}

/**
 * Everything the inner card pages show: functions & ceremonies (with descriptions and dress
 * codes), welcome and compliments names, RSVP contacts and deadline, a note and a hashtag.
 */
export function CardDetailsPanel({ event, onUpgrade }: { event: EventDto; onUpgrade: () => void }) {
  const qc = useQueryClient();
  const t = useTranslations('pages');
  const [fns, setFns] = useState<FnDraft[]>(() => fromEvent(event));
  const [c, setC] = useState<EventContent>(event.content);
  const [welcome, setWelcome] = useState((event.content.welcomeLines ?? []).join('\n'));
  const [compliments, setCompliments] = useState((event.content.complimentsLines ?? []).join('\n'));
  const [contacts, setContacts] = useState(() => {
    const r = event.content.rsvpContacts ?? [];
    return [0, 1, 2].map((i) => ({ name: r[i]?.name ?? '', phone: r[i]?.phone ?? '' }));
  });
  const [timezone, setTimezone] = useState(event.settings.timezone);
  const [rsvpBy, setRsvpBy] = useState(
    event.settings.rsvpDeadline
      ? isoToWall(event.settings.rsvpDeadline, event.settings.timezone).date
      : '',
  );

  useEffect(() => {
    setFns(fromEvent(event));
    setTimezone(event.settings.timezone);
    setC(event.content);
  }, [event]);

  const save = useMutation({
    mutationFn: (patch: UpdateEventInput) =>
      api<EventDto>(`/events/${event.id}`, { method: 'PATCH', json: patch }),
    onSuccess: (updated) => {
      qc.setQueryData(qk.event(event.id), updated);
      toast.success(t('saved'));
    },
    onError: (err) =>
      err instanceof ApiError && err.requiredFeature
        ? onUpgrade()
        : toast.error((err as Error).message),
  });

  const upFn = (key: string, patch: Partial<FnDraft>) =>
    setFns((list) => list.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  const move = (i: number, d: number) =>
    setFns((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  // ---- Ceremony pack: the tradition's usual functions, one tap each ----
  const pack = ceremonyPack(event.community, event.type);
  const have = new Set(fns.map((f) => findCeremony(f.name)?.id).filter(Boolean));
  const missing = pack.filter((c) => !have.has(c.id));
  /** The wedding day: the function that is the wedding itself, else the last one. */
  const weddingDay = (fns.find((f) => findCeremony(f.name)?.day === 0) ?? fns[fns.length - 1])
    ?.date;
  function addCeremonies(list: Ceremony[]) {
    if (!weddingDay) return toast.message(t('ceremonyNeedDate'));
    const main = fns.find((f) => f.venueName.trim()) ?? fns[0];
    const room = 12 - fns.length;
    const added: FnDraft[] = list.slice(0, Math.max(0, room)).map((c, i) => {
      const { date, time } = isoToWall(ceremonyStart(c, weddingDay), DEFAULT_TIME_ZONE);
      return {
        key: `new-${Date.now()}-${i}`,
        name: ceremonyText(c.name, event.language),
        date,
        time,
        venueName: main?.venueName ?? '',
        venueAddress: main?.venueAddress ?? '',
        dressCode: ceremonyText(c.dress, event.language),
        notes: ceremonyText(c.about, event.language),
      };
    });
    // Keep the schedule in date order.
    setFns((l) =>
      [...l, ...added].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)),
    );
    if (list.length > room) toast.message(t('ceremonyMax'));
  }

  function submit() {
    const bad = fns.find((f) => !f.name.trim() || !f.venueName.trim() || !f.date);
    if (bad) return toast.error(t('needFields'));
    const functions: Array<EventFunctionInput> = fns.map((f) => ({
      ...(f.id ? { id: f.id } : {}),
      name: f.name.trim(),
      startsAt: wallToIso(f.date, f.time, timezone),
      venueName: f.venueName.trim(),
      venueAddress: f.venueAddress.trim() || undefined,
      dressCode: f.dressCode.trim() || undefined,
      notes: f.notes.trim() || undefined,
      mapUrl: f.mapUrl,
    }));
    const content: EventContent = {
      ...event.content,
      welcomeTitle: c.welcomeTitle?.trim() || undefined,
      welcomeLines: lines(welcome).slice(0, 16),
      complimentsTitle: c.complimentsTitle?.trim() || undefined,
      complimentsLines: lines(compliments).slice(0, 12),
      rsvpContacts: contacts
        .map((r) => ({ name: r.name.trim(), phone: r.phone.trim() }))
        .filter((r) => r.name || r.phone),
      note: c.note?.trim() || undefined,
      hashtag: c.hashtag?.trim()
        ? c.hashtag.trim().startsWith('#')
          ? c.hashtag.trim()
          : `#${c.hashtag.trim()}`
        : undefined,
    };
    save.mutate({
      functions,
      content,
      // Sent together with the times: the typed clock time stays, in the chosen zone.
      settings: {
        timezone,
        rsvpDeadline: rsvpBy ? wallToIso(rsvpBy, '23:59', timezone) : null,
      },
    });
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-medium">{t('title')}</h2>
        <p className="mt-1 text-[0.95rem] text-ink-soft">{t('body')}</p>
      </div>

      {/* Functions */}
      <div className="flex flex-col gap-3">
        <h3 className="text-[1.0625rem]">{t('functions')}</h3>
        <ol className="flex flex-col gap-3">
          {fns.map((f, i) => (
            <li key={f.key} className="rounded-xl rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  <span aria-hidden>{ICON_EMOJI[functionIcon(f.name)] ?? '🌸'}</span>
                  {f.name || t('functionN', { n: i + 1 })}
                </span>
                <span className="flex text-ink-soft touch:gap-4">
                  <button
                    type="button"
                    aria-label={t('moveUp')}
                    className="hit relative grid size-8 place-items-center rounded hover:bg-ink/[0.04] disabled:opacity-30"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('moveDown')}
                    className="hit relative grid size-8 place-items-center rounded hover:bg-ink/[0.04] disabled:opacity-30"
                    disabled={i === fns.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('removeFn')}
                    className="hit relative grid size-8 place-items-center rounded text-sindoor hover:bg-sindoor/10 disabled:opacity-30"
                    disabled={fns.length <= 1}
                    onClick={() => setFns((l) => l.filter((x) => x.key !== f.key))}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2" lang={event.language}>
                <Field label={t('name')}>
                  {(id) => (
                    <Input
                      id={id}
                      value={f.name}
                      placeholder={t('namePh')}
                      onChange={(e) => upFn(f.key, { name: e.target.value })}
                    />
                  )}
                </Field>
                <div className="grid grid-cols-[1.35fr_1fr] gap-3">
                  <Field label={t('date')}>
                    {(id) => (
                      <DatePicker
                        id={id}
                        value={f.date}
                        onChange={(v) => upFn(f.key, { date: v })}
                      />
                    )}
                  </Field>
                  <Field label={t('time')}>
                    {(id) => (
                      <TimePicker
                        id={id}
                        value={f.time}
                        onChange={(v) => upFn(f.key, { time: v })}
                      />
                    )}
                  </Field>
                </div>
                <Field label={t('venue')}>
                  {(id) => (
                    <Input
                      id={id}
                      value={f.venueName}
                      onChange={(e) => upFn(f.key, { venueName: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={t('address')}>
                  {(id) => (
                    <Input
                      id={id}
                      value={f.venueAddress}
                      onChange={(e) => upFn(f.key, { venueAddress: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={t('dress')}>
                  {(id) => (
                    <Input
                      id={id}
                      value={f.dressCode}
                      placeholder={t('dressPh')}
                      onChange={(e) => upFn(f.key, { dressCode: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={t('desc')}>
                  {(id) => (
                    <Input
                      id={id}
                      value={f.notes}
                      maxLength={300}
                      placeholder={t('descPh')}
                      onChange={(e) => upFn(f.key, { notes: e.target.value })}
                    />
                  )}
                </Field>
              </div>
            </li>
          ))}
        </ol>
        <TimeZoneField value={timezone} onChange={setTimezone} />
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          disabled={fns.length >= 12}
          onClick={() => {
            const last = fns[fns.length - 1];
            setFns((l) => [
              ...l,
              {
                key: `new-${Date.now()}`,
                name: '',
                date: last?.date ?? '',
                time: '18:00',
                venueName: last?.venueName ?? '',
                venueAddress: last?.venueAddress ?? '',
                dressCode: '',
                notes: '',
              },
            ]);
          }}
        >
          <Plus className="size-4" /> {t('addFn')}
        </Button>
        {missing.length > 0 && (
          <div className="rounded-xl border border-dashed border-ink/20 p-4">
            <p className="font-medium">{t('ceremonyTitle')}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{t('ceremonyBody')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {missing.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={fns.length >= 12}
                  onClick={() => addCeremonies([c])}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 px-3 text-sm hover:border-ink/40 disabled:opacity-40"
                >
                  <span aria-hidden>{ICON_EMOJI[c.icon] ?? '🌸'}</span>
                  {ceremonyText(c.name, event.language)}
                  <Plus className="size-3.5 opacity-60" aria-hidden />
                </button>
              ))}
              {missing.length > 1 && (
                <Button
                  size="sm"
                  variant="line"
                  disabled={fns.length >= 12}
                  onClick={() => addCeremonies(missing)}
                >
                  {t('ceremonyAll')}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Welcome & compliments */}
      <div className="grid gap-4 md:grid-cols-2" lang={event.language}>
        <div className="flex flex-col gap-3">
          <h3 className="text-[1.0625rem]">{t('welcome')}</h3>
          <Field label={t('heading')} hint={t('welcomeHint')}>
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                value={c.welcomeTitle ?? ''}
                onChange={(e) => setC({ ...c, welcomeTitle: e.target.value })}
              />
            )}
          </Field>
          <Field label={t('names')}>
            {(id) => (
              <Textarea
                id={id}
                rows={4}
                value={welcome}
                onChange={(e) => setWelcome(e.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-[1.0625rem]">{t('compliments')}</h3>
          <Field label={t('heading')} hint={t('complimentsHint')}>
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                value={c.complimentsTitle ?? ''}
                onChange={(e) => setC({ ...c, complimentsTitle: e.target.value })}
              />
            )}
          </Field>
          <Field label={t('names')}>
            {(id) => (
              <Textarea
                id={id}
                rows={4}
                value={compliments}
                onChange={(e) => setCompliments(e.target.value)}
              />
            )}
          </Field>
        </div>
      </div>

      {/* RSVP */}
      <div className="flex flex-col gap-3">
        <h3 className="text-[1.0625rem]">{t('rsvp')}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {contacts.map((r, i) => (
            <div key={i} className="contents">
              <Field label={t('contactN', { n: i + 1 })}>
                {(id) => (
                  <Input
                    id={id}
                    value={r.name}
                    onChange={(e) =>
                      setContacts(
                        contacts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                      )
                    }
                  />
                )}
              </Field>
              <Field label={t('phone')}>
                {(id) => (
                  <Input
                    id={id}
                    type="tel"
                    inputMode="tel"
                    value={r.phone}
                    onChange={(e) =>
                      setContacts(
                        contacts.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)),
                      )
                    }
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
        <Field label={t('rsvpBy')} hint={t('rsvpByHint')}>
          {(id, desc) => (
            <DatePicker
              id={id}
              aria-describedby={desc}
              className="max-w-64"
              clearable
              min={todayYmd()}
              value={rsvpBy}
              onChange={setRsvpBy}
            />
          )}
        </Field>
      </div>

      {/* Note & hashtag */}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]" lang={event.language}>
        <Field label={t('note')} hint={t('noteHint')}>
          {(id, desc) => (
            <Input
              id={id}
              aria-describedby={desc}
              maxLength={240}
              value={c.note ?? ''}
              onChange={(e) => setC({ ...c, note: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('hashtag')}>
          {(id) => (
            <Input
              id={id}
              maxLength={40}
              placeholder="#PriyaWedsRahul"
              value={c.hashtag ?? ''}
              onChange={(e) => setC({ ...c, hashtag: e.target.value })}
            />
          )}
        </Field>
      </div>

      <Button onClick={submit} loading={save.isPending} className="self-start">
        {t('save')}
      </Button>
    </section>
  );
}
