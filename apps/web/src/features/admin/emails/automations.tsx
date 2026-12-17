'use client';

import {
  AUTOMATION_TRIGGER_INFO,
  AUTOMATION_TRIGGERS,
  describeAudience,
  describeTrigger,
  NOTIFICATION_TYPE_INFO,
  WEEKDAYS,
  type AudiencePreviewDto,
  type AutomationCadence,
  type AutomationTrigger,
  type AutomationTriggerConfig,
  type EmailAutomationDto,
} from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FlaskConical, Pencil, Play, Plus, Trash2, Workflow } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/ui/load-error';
import { confirmDialog } from '@/components/ui/confirm';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { ago, Badge, Empty, num, pct, Segmented, Skeleton, Table, Toggle } from '@/features/admin/ui';
import { api } from '@/lib/api';
import { AUTOMATION_PRESETS, type AutomationPreset } from './presets';
import { call } from '@/features/admin/call';
import { AudiencePicker, audienceDraftFrom, audienceJson, DEFAULT_AUDIENCE, type AudienceDraft } from './audience-picker';
import { ChannelPicker } from './channel-picker';
import { Group } from './group';
import { LivePreview } from './mail-preview';
import { EMPTY_MESSAGE, messageFrom, messageJson, messageValid, type Locale, type MessageDraft } from './message-draft';
import { MessageFields } from './message-fields';
import { TestRecipientsInput, useTestRecipients } from './test-recipients';
import { TypeDot } from './type-dot';
import { TypePicker } from './type-picker';

interface CouponLite {
  code: string;
  active: boolean;
}

export function Automations({ initial }: { initial?: AutomationPreset | null }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'automations'], queryFn: () => api<EmailAutomationDto[]>('/admin/emails/automations') });
  const [editing, setEditing] = useState<EmailAutomationDto | AutomationPreset | 'new' | null>(initial ?? null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'automations'] });

  if (editing) return <AutomationEditor start={editing} onClose={() => setEditing(null)} onChanged={refresh} />;

  const toggle = async (a: EmailAutomationDto, on: boolean) => {
    if (on && !(await confirmDialog(`Switch on “${a.name}”? It starts sending on its next run (${describeTrigger(a.trigger, a.config).toLowerCase()}).`))) return;
    await call(api(`/admin/emails/automations/${a.id}/active`, { method: 'POST', json: { active: on } }), on ? 'Automation on' : 'Automation paused');
    void refresh();
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-[var(--radius-card)] border border-ink/10 bg-surface">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
          <div>
            <h2 className="text-[0.9375rem] font-medium">Automations</h2>
            <p className="mt-0.5 max-w-2xl text-[0.8125rem] text-ink-soft">
              Emails that send themselves: on a schedule, after sign-up, when someone goes quiet, before or after their event. Checked every 15 minutes; each person gets each automation once per
              period.
            </p>
          </div>
          <Button size="sm" variant="solid" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> New automation
          </Button>
        </header>
        {!data && isError ? (
          <LoadError className="m-5" onRetry={refetch} />
        ) : isLoading ? (
          <Skeleton className="m-5 h-32" />
        ) : !data?.length ? (
          <div className="px-5 py-5">
            <Empty icon={<Workflow className="size-6" />} title="No automations yet">
              Start from one of the ready-made ones below. They are created switched off so you can check them first.
            </Empty>
          </div>
        ) : (
          <Table head={['Automation', 'When', 'Audience', 'Sent · 7 days', 'Opened', 'Clicked', 'Last sent', 'On', '']}>
            {data.map((a) => (
              <tr key={a.id}>
                <td className="max-w-72">
                  <p className="flex items-center gap-2 truncate font-medium">
                    <TypeDot type={a.type} /> {a.name}
                  </p>
                  <p className="truncate text-xs text-ink-soft">{NOTIFICATION_TYPE_INFO[a.type].label}</p>
                </td>
                <td className="whitespace-nowrap text-ink-soft">{describeTrigger(a.trigger, a.config)}</td>
                <td className="max-w-56 truncate text-ink-soft">{describeAudience(a.audience)}</td>
                <td className="whitespace-nowrap tabular-nums">
                  {num(a.sent7d)} <span className="text-xs text-ink-soft">· {num(a.sentCount)} total{a.whatsappSentCount ? ` · ${num(a.whatsappSentCount)} WhatsApp` : ''}</span>
                </td>
                <td className="whitespace-nowrap tabular-nums">{a.sentCount ? pct(a.openedCount, a.deliveredCount || a.sentCount) : '—'}</td>
                <td className="whitespace-nowrap tabular-nums">{a.sentCount ? pct(a.clickedCount, a.deliveredCount || a.sentCount) : '—'}</td>
                <td className="whitespace-nowrap text-ink-soft">{a.lastSentAt ? ago(a.lastSentAt) : '—'}</td>
                <td>
                  <Toggle checked={a.active} onChange={(v) => void toggle(a, v)} label={`${a.name} on`} />
                </td>
                <td className="text-right">
                  <Button size="xs" variant="line" onClick={() => setEditing(a)}>
                    <Pencil className="size-3.5" /> Edit
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </section>

      <section>
        <p className="mb-2.5 text-[0.8125rem] font-medium text-ink">Ready-made automations</p>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {AUTOMATION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setEditing(p)}
              className="flex flex-col gap-1.5 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 text-left transition-colors hover:border-ink/30"
            >
              <span className="flex items-center gap-2 text-[0.875rem] font-medium">
                <TypeDot type={p.message.type} /> {p.name}
              </span>
              <span className="text-xs leading-relaxed text-ink-soft">{p.hint}</span>
              <span className="mt-auto pt-1 text-xs text-ink-soft">{describeTrigger(p.trigger, p.config)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

const isSaved = (s: unknown): s is EmailAutomationDto => !!s && typeof s === 'object' && 'createdAt' in s;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'am' : 'pm'}`;

function AutomationEditor({ start, onClose, onChanged }: { start: EmailAutomationDto | AutomationPreset | 'new'; onClose: () => void; onChanged: () => void }) {
  const [saved, setSaved] = useState<EmailAutomationDto | null>(isSaved(start) ? start : null);
  const [name, setName] = useState(start === 'new' ? '' : start.name);
  const [active, setActive] = useState(isSaved(start) ? start.active : false);
  const [trigger, setTrigger] = useState<AutomationTrigger>(start === 'new' ? 'recurring' : start.trigger);
  const [config, setConfig] = useState<AutomationTriggerConfig>(start === 'new' ? { cadence: 'weekly', weekday: 1, hour: 10 } : start.config);
  const [msg, setMsg] = useState<MessageDraft>(start === 'new' ? EMPTY_MESSAGE : isSaved(start) ? messageFrom(start) : start.message);
  const [aud, setAud] = useState<AudienceDraft>(start === 'new' ? DEFAULT_AUDIENCE : audienceDraftFrom(start.audience));
  const [dirty, setDirty] = useState(!isSaved(start));
  const [busy, setBusy] = useState<'save' | 'test' | 'run' | 'delete' | null>(null);
  const [sample, setSample] = useState<AudiencePreviewDto['sample']>();
  const onPreview = useCallback((p?: AudiencePreviewDto) => setSample(p?.sample), []);
  const touch = () => setDirty(true);
  const [lang, setLang] = useState<Locale>('en');
  const testTo = useTestRecipients();

  const { data: coupons } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => api<CouponLite[]>('/admin/coupons') });
  const { data: recent } = useQuery({
    queryKey: ['admin', 'automation-recent', saved?.id],
    queryFn: () => api<Array<{ email: string | null; name: string | null; period: string; at: string }>>(`/admin/emails/automations/${saved!.id}/recent`),
    enabled: !!saved,
  });
  const { data: due } = useQuery({
    queryKey: ['admin', 'automation-due', saved?.id, saved?.updatedAt],
    queryFn: () => api<{ count: number }>(`/admin/emails/automations/${saved!.id}/due`),
    enabled: !!saved,
  });

  const info = AUTOMATION_TRIGGER_INFO[trigger];
  const setCfg = (p: Partial<AutomationTriggerConfig>) => {
    setConfig((c) => ({ ...c, ...p }));
    touch();
  };

  const body = () => ({ name: name.trim(), ...messageJson(msg), trigger, config: { ...config, days: info.days ? (config.days ?? info.days.default) : null }, audience: audienceJson(aud), active });

  async function run<T>(kind: NonNullable<typeof busy>, fn: () => Promise<T>): Promise<T | null> {
    setBusy(kind);
    try {
      return await fn();
    } catch {
      return null;
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    run('save', async () => {
      const r = await call(
        api<EmailAutomationDto>(saved ? `/admin/emails/automations/${saved.id}` : '/admin/emails/automations', { method: saved ? 'PUT' : 'POST', json: body() }),
        active ? 'Saved. It runs on the next check.' : 'Saved (switched off)',
      );
      setSaved(r);
      setDirty(false);
      onChanged();
      return r;
    });

  async function test() {
    const a = dirty || !saved ? await save() : saved;
    if (!a) return;
    await run('test', async () => {
      const r = await call(api<{ to: string }>(`/admin/emails/automations/${a.id}/test`, { method: 'POST', json: { to: testTo.list } }));
      toast.success(`Test sent to ${r.to}`);
    });
  }

  async function runNow() {
    if (!saved || !(await confirmDialog(`Run “${saved.name}” now? About ${num(due?.count ?? 0)} ${due?.count === 1 ? 'person is' : 'people are'} due. Nobody gets it twice for the same period.`))) return;
    await run('run', () => call(api(`/admin/emails/automations/${saved.id}/run`, { method: 'POST' }), 'Queued. Sending starts within a minute.'));
  }

  async function remove() {
    if (!saved || !(await confirmDialog(`Delete “${saved.name}”? Its send history goes too.`))) return;
    const ok = await run('delete', () => call(api(`/admin/emails/automations/${saved.id}`, { method: 'DELETE' }), 'Automation deleted'));
    if (ok !== null) {
      onChanged();
      onClose();
    }
  }

  const canSave = name.trim().length >= 2 && messageValid(msg) && (trigger !== 'recurring' || !!config.cadence);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-xs text-ink-soft hover:text-ink touch:min-h-10">
          <ArrowLeft className="size-3.5" /> All automations
        </button>
        <div className="flex items-center gap-2">
          {saved && due && <span className="text-xs text-ink-soft">{num(due.count)} due on the next run</span>}
          <Badge tone={active ? 'good' : 'neutral'}>{dirty ? 'Unsaved changes' : active ? 'On' : 'Off'}</Badge>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,27rem)_1fr]">
        <div className="flex min-w-0 flex-col gap-4 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5">
          <Group n="01" title="Automation">
            <Field label="Name" hint="Only admins see this.">
              {(id) => (
                <Input
                  id={id}
                  value={name}
                  maxLength={80}
                  onChange={(e) => {
                    setName(e.target.value);
                    touch();
                  }}
                  placeholder="Weekly invitation report"
                />
              )}
            </Field>
            <label className="flex items-center justify-between gap-3 text-[0.875rem]">
              <span>
                Switched {active ? 'on' : 'off'}
                <span className="block text-xs text-ink-soft">{active ? 'Sends on every 15-minute check when people are due.' : 'Nothing is sent while it is off.'}</span>
              </span>
              <Toggle
                checked={active}
                onChange={(v) => {
                  setActive(v);
                  touch();
                }}
                label="Automation on"
              />
            </label>
          </Group>

          <Group n="02" title="When">
            <Field label="Trigger" hint={info.hint}>
              {(id) => (
                <Select
                  id={id}
                  value={trigger}
                  onChange={(e) => {
                    const t = e.target.value as AutomationTrigger;
                    setTrigger(t);
                    setConfig(t === 'recurring' ? { cadence: 'weekly', weekday: 1, hour: 10, skipQuiet: config.skipQuiet } : { days: AUTOMATION_TRIGGER_INFO[t].days?.default, skipQuiet: config.skipQuiet });
                    touch();
                  }}
                >
                  {AUTOMATION_TRIGGERS.map((t) => (
                    <option key={t} value={t}>
                      {AUTOMATION_TRIGGER_INFO[t].label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {info.days && (
              <Field label={info.days.label}>
                {(id) => (
                  <Input
                    id={id}
                    type="number"
                    min={info.days!.min}
                    max={info.days!.max}
                    value={config.days ?? info.days!.default}
                    onChange={(e) => setCfg({ days: Math.max(info.days!.min, Math.min(info.days!.max, Number(e.target.value) || 0)) })}
                    className="w-28"
                  />
                )}
              </Field>
            )}
            {trigger === 'recurring' && (
              <>
                <Segmented
                  value={(config.cadence ?? 'weekly') as AutomationCadence}
                  onChange={(c) => setCfg({ cadence: c })}
                  label="How often"
                  options={[
                    { value: 'daily', label: 'Daily' },
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'monthly', label: 'Monthly' },
                  ]}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  {config.cadence === 'weekly' && (
                    <Field label="Day">
                      {(id) => (
                        <Select id={id} value={String(config.weekday ?? 1)} onChange={(e) => setCfg({ weekday: Number(e.target.value) })}>
                          {WEEKDAYS.map((d, i) => (
                            <option key={d} value={i}>
                              {d}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  )}
                  {config.cadence === 'monthly' && (
                    <Field label="Day of month">
                      {(id) => (
                        <Select id={id} value={String(config.monthday ?? 1)} onChange={(e) => setCfg({ monthday: Number(e.target.value) })}>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  )}
                  <Field label="From (IST)">
                    {(id) => (
                      <Select id={id} value={String(config.hour ?? 10)} onChange={(e) => setCfg({ hour: Number(e.target.value) })}>
                        {HOURS.map((h) => (
                          <option key={h} value={h}>
                            {hourLabel(h)}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
              </>
            )}
            {msg.type === 'invitation_report' && (
              <label className="flex items-center justify-between gap-3 text-[0.875rem]">
                <span>
                  Skip quiet invitations
                  <span className="block text-xs text-ink-soft">No mail when an invitation had no views, replies or wishes in the period.</span>
                </span>
                <Toggle checked={!!config.skipQuiet} onChange={(v) => setCfg({ skipQuiet: v })} label="Skip quiet invitations" />
              </label>
            )}
            <p className="text-xs text-ink-soft">Runs: {describeTrigger(trigger, { ...config, days: config.days ?? info.days?.default })}.</p>
          </Group>

          <Group n="03" title="Type">
            <TypePicker
              value={msg.type}
              onChange={(type) => {
                setMsg((m) => ({ ...m, type }));
                touch();
              }}
            />
          </Group>

          <Group n="04" title="Audience">
            <ChannelPicker
              value={msg.channel}
              type={msg.type}
              onChange={(channel) => {
                setMsg((m) => ({ ...m, channel }));
                touch();
              }}
            />
            <AudiencePicker
              channel={msg.channel}
              value={aud}
              onChange={(a) => {
                setAud(a);
                touch();
              }}
              type={msg.type}
              onPreview={onPreview}
              note={<p className="text-xs text-ink-soft">Counted across everyone; the trigger then picks who is due each run.</p>}
            />
          </Group>

          <MessageFields
            value={msg}
            onChange={(p) => {
              setMsg((m) => ({ ...m, ...p }));
              touch();
            }}
            coupons={coupons}
            start={5}
            lang={lang}
            onLang={setLang}
          />

          <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-4">
            <Button size="sm" variant="solid" onClick={() => void save()} loading={busy === 'save'} disabled={!canSave || !dirty}>
              Save
            </Button>
            <Button size="sm" variant="line" onClick={() => void test()} loading={busy === 'test'} disabled={!canSave}>
              <FlaskConical className="size-3.5" /> Send me a test
            </Button>
            {saved?.active && !dirty && (
              <Button size="sm" variant="line" onClick={() => void runNow()} loading={busy === 'run'}>
                <Play className="size-3.5" /> Run now
              </Button>
            )}
            {saved && (
              <Button size="sm" variant="danger" onClick={() => void remove()} loading={busy === 'delete'} className="ml-auto">
                <Trash2 className="size-3.5" /> Delete
              </Button>
            )}
            <TestRecipientsInput value={testTo.text} onChange={testTo.setText} />
          </div>

          {saved && (
            <div className="border-t border-ink/10 pt-4">
              <p className="mb-2 text-[0.8125rem] font-medium text-ink">Recently sent · {num(saved.sentCount)} total</p>
              {!recent?.length ? (
                <p className="text-xs text-ink-soft">Nobody yet.</p>
              ) : (
                <ul className="flex max-h-56 flex-col divide-y divide-ink/10 overflow-y-auto text-[0.8125rem]">
                  {recent.map((r, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 truncate">{r.name || r.email}</span>
                      <span className="shrink-0 text-xs text-ink-soft">{ago(r.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <LivePreview draft={msg} sample={sample} locale={lang} onLocale={setLang} />
      </div>
    </div>
  );
}
