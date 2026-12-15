'use client';

import type { EventDto, GuestDto, GuestInput } from '@cardai/shared';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { api } from '@/lib/api';
import { GuestFileImport } from './guest-import';
import { cleanPhone } from './guest-parse';

/** Parses "Name, phone, group" lines (paste from Excel / notes / WhatsApp). */
function parsePasted(text: string): GuestInput[] {
  return text
    .split('\n')
    .map((l) => l.split(/[,\t;]/).map((s) => s.trim()))
    .filter(([name]) => name && name.toLowerCase() !== 'name')
    .map(([name, phone, group]) => ({
      name: name!.slice(0, 100),
      phone: cleanPhone(phone),
      groupLabel: group?.slice(0, 40) || undefined,
      maxPax: 2,
    }));
}

/** One guest by hand, a pasted list, or a file. Keeps its own typing, so the guest list behind it stays still. */
export function AddGuestsDialog({
  event,
  open,
  onClose,
  importing,
  onImport,
  onAdded,
  onError,
}: {
  event: EventDto;
  open: boolean;
  onClose: () => void;
  importing: boolean;
  onImport: (list: GuestInput[], done?: () => void) => void;
  onAdded: () => unknown;
  onError: (err: unknown) => void;
}) {
  const t = useTranslations('guests');
  const [paste, setPaste] = useState('');
  const pasted = useMemo(() => parsePasted(paste), [paste]);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    salutation: '',
    groupLabel: '',
    maxPax: 2,
  });
  const addOne = useMutation({
    mutationFn: () =>
      api<GuestDto>(`/events/${event.id}/guests`, {
        method: 'POST',
        json: {
          name: form.name,
          phone: form.phone || undefined,
          salutation: form.salutation || undefined,
          groupLabel: form.groupLabel || undefined,
          maxPax: form.maxPax,
        },
      }),
    onSuccess: () => {
      setForm({ name: '', phone: '', salutation: '', groupLabel: form.groupLabel, maxPax: 2 });
      onAdded();
    },
    onError,
  });

  return (
    <Dialog open={open} onClose={onClose} title={t('addGuests')}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          addOne.mutate();
        }}
      >
        <Field label={t('name')}>
          {(id) => (
            <Input
              id={id}
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('mobileOpt')}>
          {(id) => (
            <Input
              id={id}
              inputMode="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('greeting')} hint={t('greetingHint')}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              value={form.salutation}
              onChange={(e) => setForm({ ...form, salutation: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('group')} hint={t('groupHint')}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              maxLength={40}
              value={form.groupLabel}
              onChange={(e) => setForm({ ...form, groupLabel: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('pax')}>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              value={form.maxPax}
              onChange={(e) => setForm({ ...form, maxPax: Number(e.target.value) })}
            />
          )}
        </Field>
        <Button type="submit" loading={addOne.isPending}>
          {t('addGuest')}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-ink-soft">
        <span className="h-px flex-1 bg-ink/10" />
        {t('orPaste')}
        <span className="h-px flex-1 bg-ink/10" />
      </div>

      <Field label={t('pasteLabel')} hint={t('pasteHint')}>
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={5}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder={'Gupta Ji, 9811111111, Bride side\nAnita, 9822222222'}
          />
        )}
      </Field>
      <div className="my-6 flex items-center gap-3 text-xs text-ink-soft">
        <span className="h-px flex-1 bg-ink/10" />
        {t('orUpload')}
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <GuestFileImport busy={importing} onImport={(list) => onImport(list)} />
      <Button
        variant="line"
        className="mt-3"
        disabled={!pasted.length}
        loading={importing}
        onClick={() => onImport(pasted, () => setPaste(''))}
      >
        {t('addN', { n: pasted.length || '' })}
      </Button>
    </Dialog>
  );
}
