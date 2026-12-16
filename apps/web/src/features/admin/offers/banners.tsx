'use client';

import { ANNOUNCEMENT_TONES } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Megaphone, Plus } from 'lucide-react';
import { useState } from 'react';
import { call } from '@/features/admin/call';
import { qk } from '@/lib/hooks';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/field';
import { Badge, Empty, fromLocalInput, shortDate, Skeleton, toDate, toLocalInput } from '@/features/admin/ui';
import { api } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';
import { DateRange, RowActions, SectionCard, liveState } from './shared';

interface Banner {
  id: string;
  message: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  tone: (typeof ANNOUNCEMENT_TONES)[number];
  audience: 'all' | 'landing' | 'app';
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
}

// ---------------- Banners ----------------

const TONE_CLASS = { marigold: 'bg-marigold text-[#1a1300]', indigo: 'bg-[#083b52] text-white', sindoor: 'bg-[#b5121b] text-white' } as const;

export function Banners() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'announcements'], queryFn: () => api<Banner[]>('/admin/announcements') });
  const [editing, setEditing] = useState<Banner | 'new' | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    void qc.invalidateQueries({ queryKey: qk.offers });
  };
  const body = (b: Banner) => ({ ...b, id: undefined, startsAt: b.startsAt ? toDate(b.startsAt)!.toISOString() : null, endsAt: b.endsAt ? toDate(b.endsAt)!.toISOString() : null });

  return (
    <SectionCard
      title="Announcement banners"
      description="A strip across the top of the site. Visitors can close it; the newest live banner shows first."
      action={
        <Button size="sm" variant="solid" onClick={() => setEditing('new')}>
          <Plus className="size-4" /> New banner
        </Button>
      }
    >
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="m-5 h-32" />
      ) : !data?.length ? (
        <div className="p-5">
          <Empty icon={<Megaphone className="size-6" />} title="No banners yet">
            Announce a sale, a new template collection or a festival offer.
          </Empty>
        </div>
      ) : (
        <ul className="flex flex-col gap-3 p-5">
          {data.map((b) => {
            const st = liveState(b);
            return (
              <li key={b.id} className="overflow-hidden rounded-[var(--radius-control)] border border-ink/10">
                <div className={clsx('px-4 py-2 text-center text-sm font-medium', TONE_CLASS[b.tone])}>
                  {b.message} {b.ctaLabel && <span className="underline underline-offset-4">{b.ctaLabel}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                  <Badge tone={st.tone}>{st.label}</Badge>
                  <span className="text-ink-soft">{b.audience === 'all' ? 'Whole site' : b.audience === 'landing' ? 'Home page only' : 'App pages only'}</span>
                  {b.endsAt && <span className="text-ink-soft">· until {shortDate(b.endsAt)}</span>}
                  <span className="flex-1" />
                  <RowActions
                    active={b.active}
                    onToggle={(active) => void call(api(`/admin/announcements/${b.id}`, { method: 'PUT', json: body({ ...b, active }) }), active ? 'Banner on' : 'Banner off').then(refresh)}
                    onEdit={() => setEditing(b)}
                    onDelete={async () => (await confirmDialog('Delete this banner?')) && void call(api(`/admin/announcements/${b.id}`, { method: 'DELETE' }), 'Banner deleted').then(refresh)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <BannerDialog banner={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </SectionCard>
  );
}

function BannerDialog({ banner, onClose, onSaved }: { banner: Banner | null; onClose: () => void; onSaved: () => void }) {
  const [message, setMessage] = useState(banner?.message ?? '');
  const [ctaLabel, setCtaLabel] = useState(banner?.ctaLabel ?? '');
  const [ctaUrl, setCtaUrl] = useState(banner?.ctaUrl ?? '/pricing');
  const [tone, setTone] = useState<Banner['tone']>(banner?.tone ?? 'marigold');
  const [audience, setAudience] = useState<Banner['audience']>(banner?.audience ?? 'all');
  const [start, setStart] = useState(toLocalInput(banner?.startsAt));
  const [end, setEnd] = useState(toLocalInput(banner?.endsAt));
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await call(
        api(banner ? `/admin/announcements/${banner.id}` : '/admin/announcements', {
          method: banner ? 'PUT' : 'POST',
          json: {
            message: message.trim(),
            ctaLabel: ctaLabel.trim() || null,
            ctaUrl: ctaLabel.trim() && ctaUrl.trim() ? ctaUrl.trim() : null,
            tone,
            audience,
            startsAt: fromLocalInput(start),
            endsAt: fromLocalInput(end),
            active: banner?.active ?? true,
          },
        }),
        banner ? 'Banner saved' : 'Banner published',
      );
      onSaved();
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={banner ? 'Edit banner' : 'New banner'}>
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
        <div className={clsx('px-4 py-2 text-center text-sm', TONE_CLASS[tone])}>
          {message || 'Your message appears here'} {ctaLabel && <span className="underline underline-offset-4">{ctaLabel}</span>}
        </div>
        <Field label="Message">{(id) => <Input id={id} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={3} maxLength={160} placeholder="Diwali sale: 25% off every video invite" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Button text (optional)">{(id) => <Input id={id} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={30} placeholder="See offer" />}</Field>
          <Field label="Button link" hint="/pricing or https://…">
            {(id, d) => <Input id={id} aria-describedby={d} value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} maxLength={300} />}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Colour">
            {(id) => (
              <Select id={id} value={tone} onChange={(e) => setTone(e.target.value as Banner['tone'])}>
                <option value="marigold">Marigold</option>
                <option value="indigo">Peacock blue</option>
                <option value="sindoor">Sindoor red</option>
              </Select>
            )}
          </Field>
          <Field label="Show on">
            {(id) => (
              <Select id={id} value={audience} onChange={(e) => setAudience(e.target.value as Banner['audience'])}>
                <option value="all">Whole site</option>
                <option value="landing">Home page only</option>
                <option value="app">App pages only</option>
              </Select>
            )}
          </Field>
        </div>
        <DateRange start={start} end={end} onStart={setStart} onEnd={setEnd} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            {banner ? 'Save' : 'Publish banner'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
