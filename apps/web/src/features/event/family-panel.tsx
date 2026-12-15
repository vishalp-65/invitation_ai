'use client';

import { MEMBER_ROLES, type EventDto, type EventMemberDto, type MemberRole } from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarHeart, HeartHandshake, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { LoadError } from '@/components/ui/load-error';
import { api } from '@/lib/api';
import { qk, useMe } from '@/lib/hooks';
import { Panel, StatusPill } from './panel-ui';
import { Select } from '@/components/ui/select';
import { useConfirmRemove } from './use-confirm-remove';

/** Co-hosts (family members who help) and how the invitation is released. */
export function FamilyPanel({ event }: { event: EventDto }) {
  const qc = useQueryClient();
  const t = useTranslations('family');
  const { data: me } = useMe();
  const owner = event.access === 'owner';
  const key = ['events', event.id, 'members'] as const;
  const {
    data: members,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: () => api<{ items: EventMemberDto[] }>(`/events/${event.id}/members`),
    select: (d) => d.items,
  });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('guests');
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const fail = (err: unknown) => toast.error((err as Error).message);

  const invite = useMutation({
    mutationFn: () =>
      api<EventMemberDto>(`/events/${event.id}/members`, { method: 'POST', json: { email, role } }),
    onSuccess: (m) => {
      toast.success(
        m.accepted ? t('joinedToast', { email: m.email }) : t('sentToast', { email: m.email }),
      );
      setEmail('');
      refresh();
    },
    onError: fail,
  });
  const setMemberRole = (m: EventMemberDto, r: MemberRole) =>
    api(`/events/${event.id}/members/${m.id}`, { method: 'PATCH', json: { role: r } }).then(
      refresh,
      fail,
    );
  const confirmRemove = useConfirmRemove();
  const remove = async (m: EventMemberDto) => {
    const self = m.email === me?.email?.toLowerCase();
    if (
      !(await (self
        ? confirmRemove(t('leave'), undefined, t('leave'))
        : confirmRemove(t('removeEmail', { email: m.email }))))
    )
      return;
    await api(`/events/${event.id}/members/${m.id}`, { method: 'DELETE' }).then(refresh, fail);
  };

  const std = useMutation({
    mutationFn: (on: boolean) =>
      api<EventDto>(`/events/${event.id}`, {
        method: 'PATCH',
        json: { settings: { saveTheDate: on } },
      }),
    onSuccess: (updated) => {
      qc.setQueryData(qk.event(event.id), updated);
      toast.success(updated.settings.saveTheDate ? t('stdOn') : t('stdOff'));
    },
    onError: fail,
  });

  return (
    <div className="flex flex-col gap-6">
      <Panel title={t('title')} description={t('body')}>
        {!members && isError && <LoadError className="m-4" onRetry={refetch} />}
        {isLoading && <div className="skeleton h-14" />}
        {members && members.length === 0 && (
          <div className="flex items-center gap-3 rounded-[var(--radius-control)] border border-dashed border-ink/20 px-5 py-6 text-sm text-ink-soft">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
              <HeartHandshake className="size-5" strokeWidth={1.6} aria-hidden />
            </span>
            <span>
              {t('none')} {owner ? t('noneOwner') : ''}
            </span>
          </div>
        )}
        {members && members.length > 0 && (
          <ul className="divide-y divide-ink/10 rounded-[var(--radius-control)] border border-ink/10">
            {members.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{m.name ?? m.email}</p>
                    {m.name && <p className="truncate text-sm text-ink-soft">{m.email}</p>}
                  </div>
                  <StatusPill tone={m.accepted ? 'leaf' : 'maybe'}>
                    {m.accepted ? t('joined') : t('invited')}
                  </StatusPill>
                </div>
                <div className="flex items-center gap-2">
                  {owner ? (
                    <Select
                      aria-label={t('roleFor', { email: m.email })}
                      className="h-9 w-full min-w-32 text-sm sm:w-auto"
                      value={m.role}
                      onChange={(e) => void setMemberRole(m, e.target.value as MemberRole)}
                    >
                      {MEMBER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t(`role_${r}`)}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <span className="text-sm text-ink-soft">{t(`role_${m.role}`)}</span>
                  )}
                  {(owner || m.email === me?.email?.toLowerCase()) && (
                    <Button
                      size="icon"
                      variant="danger"
                      aria-label={owner ? t('removeEmail', { email: m.email }) : t('leave')}
                      onClick={() => void remove(m)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {owner && (
          <form
            className="mt-5 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              invite.mutate();
            }}
          >
            <Field label={t('email')}>
              {(id) => (
                <Input
                  id={id}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cousin@example.com"
                />
              )}
            </Field>
            <label className="flex flex-col gap-1.5 text-sm">
              <span>{t('can')}</span>
              <Select
                className="h-11 w-full"
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
              >
                {MEMBER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`role_${r}`)}
                  </option>
                ))}
              </Select>
            </label>
            <Button
              type="submit"
              className="sm:col-span-2 sm:justify-self-start"
              loading={invite.isPending}
            >
              {t('add')}
            </Button>
          </form>
        )}
        {!owner && <p className="mt-4 text-sm text-ink-soft">{t('onlyOwner')}</p>}
      </Panel>

      {(event.access === 'owner' || event.access === 'editor') && (
        <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5 sm:p-6 2xl:flex-row 2xl:items-center">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
            <CalendarHeart className="size-5" strokeWidth={1.6} aria-hidden />
          </span>
          <div className="flex-1">
            <p>{t('stdTitle')}</p>
            <p className="text-sm text-ink-soft">
              {event.settings.saveTheDate ? t('stdOnBody') : t('stdOffBody')}
            </p>
          </div>
          <Button
            variant={event.settings.saveTheDate ? 'primary' : 'line'}
            loading={std.isPending}
            onClick={() => std.mutate(!event.settings.saveTheDate)}
          >
            {event.settings.saveTheDate ? t('release') : t('switch')}
          </Button>
        </section>
      )}
    </div>
  );
}
