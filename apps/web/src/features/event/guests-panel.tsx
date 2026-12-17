'use client';

import {
  composeGuestMessage,
  getLanguage,
  whatsappShareUrl,
  type EventDto,
  type GuestDto,
  type GuestInput,
  type GuestStay,
  type SendKind,
} from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import {
  BookUser,
  ChevronRight,
  MessageSquareText,
  Printer,
  ScanLine,
  Send,
  Tv,
  SkipForward,
  UserPlus,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ProgressBar } from '@/components/ui/stats';
import { Field, Input } from '@/components/ui/field';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { AddGuestsDialog } from './add-guests-dialog';
import { GuestList } from './guest-list';
import { cleanPhone } from './guest-parse';
import { FollowUpsCard } from './follow-ups-card';
import { Panel } from './panel-ui';
import { LoadError } from '@/components/ui/load-error';
import { copyText } from '@/lib/copy-text';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { withCredit } from '@/lib/share-credit';
import { useConfirmRemove } from './use-confirm-remove';

interface ContactsManager {
  select: (
    props: string[],
    opts: { multiple: boolean },
  ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
}

type Filter = 'all' | 'unsent' | 'unopened' | 'replied' | 'noReply' | 'arrived';

const defaultKind = (g: GuestDto): SendKind =>
  g.invitedAt && g.viewCount === 0 ? 'unopened' : 'invite';

/**
 * The message is built here (not after an API round-trip) so WhatsApp opens straight from the
 * tap; browsers block pop-ups opened after an await. Same wording as the server, in the
 * invitation's language.
 */
function inviteMessage(event: EventDto, g: GuestDto, kind: SendKind = defaultKind(g)) {
  return composeGuestMessage({
    event: { language: event.language, title: event.title, timezone: event.settings.timezone },
    functions: event.functions,
    guest: g,
    kind,
    url: g.shortUrl,
    locale: getLanguage(event.language).locale,
  });
}

/** Who each tap-through queue lists (mirrors the server's send-queue filters). */
/** Labels come from messages (`send.<kind>`, `send.<kind>Hint`). */
const QUEUES: Array<{ kind: SendKind; pick: (g: GuestDto) => boolean }> = [
  { kind: 'invite', pick: (g) => !g.invitedAt },
  {
    kind: 'unopened',
    pick: (g) => Boolean(g.invitedAt) && !g.viewCount && !g.nudges.includes('unopened'),
  },
  {
    kind: 'rsvp',
    pick: (g) => Boolean(g.invitedAt) && !Object.keys(g.rsvp).length && !g.nudges.includes('rsvp'),
  },
  { kind: 'dayBefore', pick: (g) => Boolean(g.invitedAt) && !g.nudges.includes('dayBefore') },
  { kind: 'thanks', pick: (g) => Boolean(g.invitedAt) && !g.nudges.includes('thanks') },
  { kind: 'saveTheDate', pick: (g) => !g.nudges.includes('saveTheDate') },
];

export function GuestsPanel({ event, onUpgrade }: { event: EventDto; onUpgrade: () => void }) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [queue, setQueue] = useState<{ ids: string[]; kind: SendKind | null } | null>(null);
  const params = useSearchParams();
  const ts = useTranslations('send');
  const t = useTranslations('guests');
  const canManage = event.access !== 'viewer';
  const [stayFor, setStayFor] = useState<GuestDto | null>(null);
  const royale = event.features.includes('website_royale');
  const {
    data: guests,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: qk.guests(event.id),
    queryFn: () => api<{ items: GuestDto[] }>(`/events/${event.id}/guests`),
    select: (d) => d.items,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: qk.guests(event.id) });
  const confirmRemove = useConfirmRemove();
  const handle = (err: unknown) =>
    err instanceof ApiError && err.requiredFeature
      ? onUpgrade()
      : toast.error((err as Error).message);

  const importMany = useMutation({
    mutationFn: (list: GuestInput[]) =>
      api<{ created: number; skipped: number }>(`/events/${event.id}/guests/import`, {
        method: 'POST',
        json: { guests: list },
      }),
    onSuccess: (r) => {
      toast.success(
        r.skipped
          ? t('addedSkipped', { n: r.created, skipped: r.skipped })
          : t('added', { n: r.created }),
      );
      setAdding(false);
      refresh();
    },
    onError: handle,
  });

  const supportsContacts = typeof navigator !== 'undefined' && 'contacts' in navigator;
  async function pickContacts() {
    try {
      const picked = await (navigator as unknown as { contacts: ContactsManager }).contacts.select(
        ['name', 'tel'],
        { multiple: true },
      );
      const list = picked
        .filter((c) => c.name?.[0])
        .map((c) => ({
          name: c.name![0]!.slice(0, 100),
          phone: cleanPhone(c.tel?.[0]),
          maxPax: 2,
        }));
      if (list.length) importMany.mutate(list);
    } catch {
      /* user cancelled */
    }
  }

  /** Opens WhatsApp (or SMS) at once, then records the send in the background. */
  function send(
    g: GuestDto,
    via: 'whatsapp' | 'sms' = 'whatsapp',
    kind: SendKind = defaultKind(g),
  ) {
    const text = withCredit(inviteMessage(event, g, kind), event.features);
    const url =
      via === 'sms'
        ? `sms:${g.phone ?? ''}?body=${encodeURIComponent(text)}`
        : whatsappShareUrl(text, g.phone);
    window.open(url, '_blank', 'noopener');
    void api(`/events/${event.id}/guests/${g.id}/send`, {
      method: 'POST',
      json: { viaApi: false, kind },
    }).then(refresh, handle);
  }

  const counts = useMemo(() => {
    const list = guests ?? [];
    return {
      all: list.length,
      unsent: list.filter((g) => !g.invitedAt).length,
      unopened: list.filter((g) => g.invitedAt && !g.viewCount).length,
      replied: list.filter((g) => Object.keys(g.rsvp).length > 0).length,
      noReply: list.filter((g) => g.invitedAt && !Object.keys(g.rsvp).length).length,
      arrived: list.filter((g) => g.checkedInAt).length,
    };
  }, [guests]);
  const shown = useMemo(
    () =>
      (guests ?? []).filter((g) =>
        filter === 'unsent'
          ? !g.invitedAt
          : filter === 'unopened'
            ? Boolean(g.invitedAt) && !g.viewCount
            : filter === 'replied'
              ? Object.keys(g.rsvp).length > 0
              : filter === 'noReply'
                ? Boolean(g.invitedAt) && !Object.keys(g.rsvp).length
                : filter === 'arrived'
                  ? Boolean(g.checkedInAt)
                  : true,
      ),
    [guests, filter],
  );
  const startQueue = (list: GuestDto[], kind: SendKind | null = null) =>
    // People with a mobile number first: WhatsApp opens their chat directly.
    list.length
      ? setQueue({
          ids: [...list].sort((a, b) => Number(!a.phone) - Number(!b.phone)).map((g) => g.id),
          kind,
        })
      : toast.message(t('nobody'));

  // Deep link from the WhatsApp bot / follow-up hints: ?queue=unopened opens that queue.
  const wanted = params.get('queue');
  const opened = useRef<string | null>(null);
  useEffect(() => {
    // Once per link: the guest list reloads after every send, and starting over would skip people.
    if (!guests || !wanted || opened.current === wanted) return;
    opened.current = wanted;
    const q = QUEUES.find((x) => x.kind === wanted);
    if (q) startQueue(guests.filter(q.pick), q.kind);
    // startQueue is recreated every render and must not retrigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guests, wanted]);
  const copy = (g: GuestDto) =>
    copyText(g.shortUrl).then((ok) => ok && toast.success(t('linkCopied')));
  /** A guest who was never sent anything goes at once; one who has their link or replied asks first. */
  const remove = async (g: GuestDto) => {
    if (
      (g.invitedAt || Object.keys(g.rsvp).length > 0) &&
      !(await confirmRemove(t('removeName', { name: g.name })))
    )
      return;
    await api(`/events/${event.id}/guests/${g.id}`, { method: 'DELETE' }).then(refresh, handle);
  };
  const openStay = (g: GuestDto) => (royale ? setStayFor(g) : onUpgrade());

  const addButtons = !canManage ? null : (
    <>
      {supportsContacts && (
        <Button variant="line" onClick={pickContacts}>
          <BookUser className="size-4" />
          {t('fromContacts')}
        </Button>
      )}
      <Button onClick={() => setAdding(true)}>
        <UserPlus className="size-4" />
        {t('addGuests')}
      </Button>
    </>
  );
  const FILTERS = ['all', 'unsent', 'unopened', 'noReply', 'replied', 'arrived'] as const;

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={t('title')}
        description={t('body')}
        actions={guests && guests.length > 0 ? addButtons : undefined}
      >
        {!guests && isError && <LoadError className="m-4" onRetry={refetch} />}
        {isLoading && (
          <div className="flex flex-col gap-2" aria-busy>
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-14" />
            ))}
          </div>
        )}

        {guests && guests.length === 0 && (
          <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ink/20 px-6 py-12 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-ink/[0.07] text-primary">
              <Users className="size-5" strokeWidth={1.6} aria-hidden />
            </span>
            <p className="mt-4 text-lg">{t('emptyTitle')}</p>
            <p className="mt-1 max-w-md text-sm text-ink-soft">{t('emptyBody')}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">{addButtons}</div>
          </div>
        )}

        {guests && guests.length > 0 && (
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2 2xl:grid-cols-6"
            role="group"
            aria-label={t('filterAria')}
          >
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={clsx(
                  'min-w-0 rounded-[var(--radius-control)] border px-3 py-3 text-start transition-colors sm:px-4',
                  filter === f
                    ? 'border-primary bg-primary/10'
                    : 'border-ink/10 hover:bg-ink/[0.03]',
                )}
              >
                <span className="block font-display text-2xl leading-tight">{counts[f]}</span>
                <span
                  className={clsx(
                    'mt-1 block text-xs [overflow-wrap:anywhere]',
                    filter === f ? 'text-ink' : 'text-ink-soft',
                  )}
                >
                  {t(`f_${f}`)}
                </span>
              </button>
            ))}
          </div>
        )}
      </Panel>

      {guests && guests.length > 0 && canManage && (
        <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-whatsapp/12 text-whatsapp">
              <WhatsAppIcon className="size-5" />
            </span>
            <div className="flex-1">
              <p>{ts('title')}</p>
              <p className="text-sm text-ink-soft">
                {ts('body', { language: getLanguage(event.language).nativeName })}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {QUEUES.map((q) => {
              const list = guests.filter(q.pick);
              return (
                <button
                  key={q.kind}
                  type="button"
                  disabled={!list.length}
                  onClick={() => startQueue(list, q.kind)}
                  className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 px-4 py-3 text-start transition-colors hover:bg-ink/[0.03] disabled:opacity-45 disabled:hover:bg-transparent"
                >
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem]">{ts(q.kind)}</span>
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {ts(`${q.kind}Hint`)}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-display text-xl">
                    {list.length}
                    <Send className="size-3.5 text-ink-soft" aria-hidden />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link
              href={`/dashboard/events/${event.id}/checkin`}
              className="inline-flex items-center gap-1.5 underline underline-offset-4 touch:min-h-10"
            >
              <ScanLine className="size-4" aria-hidden /> {ts('checkin')}
            </Link>
            <a
              href={`/host/${event.id}/wall`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 underline underline-offset-4 touch:min-h-10"
            >
              <Tv className="size-4" aria-hidden /> {ts('wall')}
            </a>
            <a
              href={`/host/${event.id}/print`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 underline underline-offset-4 touch:min-h-10"
            >
              <Printer className="size-4" aria-hidden /> {ts('printList')}
            </a>
          </p>
        </section>
      )}

      {guests && guests.length > 0 && canManage && <FollowUpsCard event={event} />}

      {guests && guests.length > 0 && (
        <GuestList
          guests={shown}
          resetKey={filter}
          searchable={guests.length > 10}
          functions={event.functions.length}
          canManage={canManage}
          onSend={send}
          onCopy={copy}
          onStay={openStay}
          onRemove={remove}
        />
      )}

      <AddGuestsDialog
        event={event}
        open={adding}
        onClose={() => setAdding(false)}
        importing={importMany.isPending}
        onImport={(list, done) => importMany.mutate(list, { onSuccess: done })}
        onAdded={refresh}
        onError={handle}
      />

      {queue && guests && (
        <SendQueue
          ids={queue.ids}
          guests={guests}
          preview={(g) => inviteMessage(event, g, queue.kind ?? defaultKind(g))}
          onSend={(g, via) => send(g, via, queue.kind ?? defaultKind(g))}
          onClose={() => setQueue(null)}
        />
      )}
      {stayFor && (
        <StayDialog
          event={event}
          guest={stayFor}
          onClose={() => setStayFor(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

/** One guest at a time: tap Send, WhatsApp opens, come back, next guest. */
function SendQueue({
  ids,
  guests,
  preview,
  onSend,
  onClose,
}: {
  ids: string[];
  guests: GuestDto[];
  preview: (g: GuestDto) => string;
  onSend: (g: GuestDto, via?: 'whatsapp' | 'sms') => void;
  onClose: () => void;
}) {
  const t = useTranslations('guests');
  const [i, setI] = useState(0);
  const [sent, setSent] = useState(0);
  const g = guests.find((x) => x.id === ids[i]);
  const done = i >= ids.length || !g;
  const next = (via?: 'whatsapp' | 'sms') => {
    if (via && g) {
      onSend(g, via);
      setSent((n) => n + 1);
    }
    setI((n) => n + 1);
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={done ? t('allDone') : t('guestOf', { i: i + 1, n: ids.length })}
    >
      {done ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-lg">{t('sentN', { n: sent })}</p>
          <p className="text-ink-soft">{t('sentHint')}</p>
          <Button onClick={onClose}>{t('close')}</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ProgressBar value={i} max={ids.length} label={t('sentN', { n: sent })} />
          <div>
            <p className="text-2xl">{g.salutation || g.name}</p>
            <p className="text-ink-soft">
              {g.phone ?? t('noNumberAsk')}
              {g.groupLabel ? `, ${g.groupLabel}` : ''}
            </p>
            <p className="mt-3 whitespace-pre-wrap break-words border-l-2 border-ink/15 pl-3 text-sm text-ink-soft">
              {preview(g)}
            </p>
          </div>
          <Button size="lg" onClick={() => next('whatsapp')}>
            <WhatsAppIcon className="size-5" /> {t('sendWhatsapp')}
          </Button>
          <div className="flex gap-2">
            {g.phone && (
              <Button variant="line" className="flex-1" onClick={() => next('sms')}>
                <MessageSquareText className="size-4" /> {t('sms')}
              </Button>
            )}
            <Button variant="line" className="flex-1" onClick={() => next()}>
              <SkipForward className="size-4" /> {t('skip')}
            </Button>
          </div>
          {i + 1 < ids.length && (
            <p className="flex items-center gap-1 text-sm text-ink-soft">
              {t('next', { name: guests.find((x) => x.id === ids[i + 1])?.name ?? '' })}{' '}
              <ChevronRight className="size-4" aria-hidden />
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}

/** Royale travel manager: what this guest sees in "Travel & stay". */
function StayDialog({
  event,
  guest,
  onClose,
  onSaved,
}: {
  event: EventDto;
  guest: GuestDto;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('guests');
  const [stay, setStay] = useState<GuestStay>(guest.stay ?? {});
  const save = useMutation({
    mutationFn: () => {
      const clean = Object.fromEntries(
        Object.entries(stay).filter(([, v]) => typeof v === 'string' && v.trim()),
      ) as GuestStay;
      return api(`/events/${event.id}/guests/${guest.id}`, {
        method: 'PATCH',
        json: { stay: Object.keys(clean).length ? clean : null },
      });
    },
    onSuccess: () => {
      toast.success(t('staySaved'));
      onSaved();
      onClose();
    },
    onError: (err) => toast.error((err as Error).message),
  });
  const f = (key: keyof GuestStay, label: string, max: number, placeholder?: string) => (
    <Field label={label}>
      {(id) => (
        <Input
          id={id}
          maxLength={max}
          placeholder={placeholder}
          value={stay[key] ?? ''}
          onChange={(e) => setStay({ ...stay, [key]: e.target.value })}
        />
      )}
    </Field>
  );
  return (
    <Dialog open onClose={onClose} title={t('stayTitle', { name: guest.name })}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {f('hotel', t('hotel'), 100, 'Hotel Clarks Amer')}
        {f('room', t('room'), 40, '204')}
        <div className="grid grid-cols-2 gap-3">
          {f('checkIn', t('checkIn'), 40, '10 Dec, 2 pm')}
          {f('checkOut', t('checkOut'), 40, '12 Dec, 11 am')}
        </div>
        {f('pickup', t('pickup'), 200, 'Jaipur Junction, 10 Dec 9:30 am')}
        {f('note', t('note'), 300)}
        <Button type="submit" loading={save.isPending}>
          {t('save')}
        </Button>
      </form>
    </Dialog>
  );
}
