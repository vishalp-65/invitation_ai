'use client';

import {
  describeAudience,
  NOTIFICATION_TYPE_INFO,
  PRODUCTS,
  type AudiencePreviewDto,
  type EmailCampaignDto,
  type EmailSuppressionDto,
  type EmailTemplateInfo,
  type ProductCode,
} from '@cardai/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowLeft, CalendarClock, Copy, FilePlus2, FlaskConical, Mail, Pencil, Plus, Send, ShieldBan, Trash2, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LoadError } from '@/components/ui/load-error';
import { PageSkeleton } from '@/components/ui/skeletons';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { DateTimePicker } from '@/components/ui/time-picker';
import { Automations } from '@/features/admin/emails/automations';
import { Overview } from '@/features/admin/emails/overview';
import { CAMPAIGN_PRESETS, type AutomationPreset, type CampaignPreset } from '@/features/admin/emails/presets';
import { call } from '@/features/admin/call';
import { AudiencePicker, audienceDraftFrom, audienceJson, DEFAULT_AUDIENCE, type AudienceDraft } from '@/features/admin/emails/audience-picker';
import { ChannelPicker } from '@/features/admin/emails/channel-picker';
import { Group } from '@/features/admin/emails/group';
import { LivePreview, MailFrame, type Rendered } from '@/features/admin/emails/mail-preview';
import { EMPTY_MESSAGE, messageFrom, messageJson, messageValid, type Locale, type MessageDraft } from '@/features/admin/emails/message-draft';
import { MessageFields } from '@/features/admin/emails/message-fields';
import { TestRecipientsInput, useTestRecipients } from '@/features/admin/emails/test-recipients';
import { TypeDot } from '@/features/admin/emails/type-dot';
import { TypePicker } from '@/features/admin/emails/type-picker';
import { Badge, dateTime, Empty, fromLocalInput, num, PageHeader, pct, Segmented, shortDate, Skeleton, statusWord, Table, toLocalInput } from '@/features/admin/ui';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/use-debounced';
import { confirmDialog } from '@/components/ui/confirm';

type Tab = 'overview' | 'campaigns' | 'automations' | 'templates' | 'suppressions';
const TABS: Tab[] = ['overview', 'campaigns', 'automations', 'templates', 'suppressions'];

interface CouponLite {
  code: string;
  description: string | null;
  kind: 'percent' | 'flat';
  value: number;
  active: boolean;
  endsAt: string | null;
}
interface SaleLite {
  id: string;
  name: string;
  percentOff: number;
  productCodes: ProductCode[];
  endsAt: string;
}

/** What a new campaign starts from: a preset, an offer shortcut, or a person from the Users page. */
interface Prefill {
  coupon?: string | null;
  sale?: string | null;
  to?: string | null;
  preset?: CampaignPreset;
}

const STATUS_TONE: Record<EmailCampaignDto['status'], 'good' | 'warn' | 'neutral' | 'bad' | 'info'> = {
  draft: 'neutral',
  scheduled: 'info',
  sending: 'warn',
  sent: 'good',
  failed: 'bad',
};
const statusLabel = (c: EmailCampaignDto) =>
  c.status === 'sending' ? 'Sending…' : c.status[0]!.toUpperCase() + c.status.slice(1);

export default function AdminEmailsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <EmailsInner />
    </Suspense>
  );
}

function EmailsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const urlPrefill: Prefill | null =
    params.get('coupon') || params.get('sale') || params.get('to') ? { coupon: params.get('coupon'), sale: params.get('sale'), to: params.get('to') } : null;
  const urlTab = params.get('tab') as Tab | null;
  const [tab, setTab] = useState<Tab>(urlPrefill ? 'campaigns' : urlTab && TABS.includes(urlTab) ? urlTab : 'overview');
  const [prefill, setPrefill] = useState<Prefill | null>(urlPrefill);
  const [autoPreset, setAutoPreset] = useState<AutomationPreset | null>(null);
  const { data: info } = useQuery({ queryKey: ['admin', 'email-templates'], queryFn: () => api<{ provider: string; items: EmailTemplateInfo[] }>('/admin/emails/templates') });

  const go = (t: Tab) => {
    setTab(t);
    setAutoPreset(null);
    if (urlPrefill) router.replace('/admin/emails');
  };

  return (
    <>
      <PageHeader
        title="Emails"
        description="Send any kind of email to any group of users (offers, product updates, bug and downtime notices, invitation analytics), automate them, and preview every automatic email Noyta sends."
        actions={
          info && (
            <Badge tone={info.provider === 'resend' ? 'good' : 'warn'}>{info.provider === 'resend' ? 'Sending via Resend' : 'Console mode: emails are only logged'}</Badge>
          )
        }
      />
      <div className="mb-5 overflow-x-auto">
        <Segmented
          value={tab}
          onChange={go}
          label="Email section"
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'campaigns', label: 'Send' },
            { value: 'automations', label: 'Automations' },
            { value: 'templates', label: 'System emails', count: info?.items.length },
            { value: 'suppressions', label: 'Blocked addresses' },
          ]}
        />
      </div>
      {tab === 'overview' && (
        <Overview
          onCampaign={(p) => {
            setPrefill({ preset: p });
            setTab('campaigns');
          }}
          onAutomation={(p) => {
            setAutoPreset(p);
            setTab('automations');
          }}
        />
      )}
      {tab === 'campaigns' && (
        <Campaigns
          prefill={prefill}
          onPrefillUsed={() => {
            setPrefill(null);
            if (urlPrefill) router.replace('/admin/emails?tab=campaigns');
          }}
        />
      )}
      {tab === 'automations' && <Automations key={autoPreset?.id ?? 'list'} initial={autoPreset} />}
      {tab === 'templates' && <Templates items={info?.items} />}
      {tab === 'suppressions' && <Suppressions />}
    </>
  );
}

// ---------------- Automatic emails gallery ----------------

function Templates({ items }: { items?: EmailTemplateInfo[] }) {
  const [kind, setKind] = useState<string>();
  const [locale, setLocale] = useState<Locale>('en');
  const selected = kind ?? items?.[0]?.kind;
  const { data } = useQuery({
    queryKey: ['admin', 'email-preview', selected, locale],
    queryFn: () => api<Rendered>(`/admin/emails/templates/${encodeURIComponent(selected!)}/preview?locale=${locale}`),
    enabled: !!selected,
    staleTime: 60_000,
  });
  const groups = useMemo(() => {
    const m = new Map<string, EmailTemplateInfo[]>();
    for (const t of items ?? []) m.set(t.group, [...(m.get(t.group) ?? []), t]);
    return [...m.entries()];
  }, [items]);

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
      <nav aria-label="Email templates" className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 lg:self-start">
        {!items && <Skeleton className="h-64" />}
        {groups.map(([group, list]) => (
          <div key={group}>
            <p className="mb-1.5 text-[0.8125rem] font-medium text-ink">{group}</p>
            <div className="flex flex-col">
              {list.map((t) => (
                <button
                  key={t.kind}
                  type="button"
                  onClick={() => setKind(t.kind)}
                  aria-current={selected === t.kind}
                  className={clsx('border-l-2 px-3 py-1.5 text-left text-[0.875rem] transition-colors', selected === t.kind ? 'border-primary font-medium text-primary' : 'border-transparent text-ink-soft hover:text-ink')}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        ))}
        <p className="border-t border-ink/10 pt-4 text-xs leading-relaxed text-ink-soft">
          Previews use sample data. Each person gets their email in the language they chose on the site. Automations run hourly and follow the same opt-in and frequency rules as campaigns.
        </p>
      </nav>
      <MailFrame html={data?.html} subject={data?.subject} tall locale={locale} onLocale={setLocale} />
    </div>
  );
}

// ---------------- Suppression list ----------------

const REASON_LABEL: Record<string, string> = { bounced: 'Bounced', complained: 'Marked as spam', manual: 'Added by hand' };

function Suppressions() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [add, setAdd] = useState('');
  const term = useDebounced(q.trim(), 300);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'suppressions', term],
    queryFn: () => api<EmailSuppressionDto[]>(`/admin/emails/suppressions${term ? `?q=${encodeURIComponent(term)}` : ''}`),
    placeholderData: keepPreviousData,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'suppressions'] });

  return (
    <section className="rounded-[var(--radius-card)] border border-ink/10 bg-surface">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
        <div>
          <h2 className="text-[0.9375rem] font-medium">Blocked addresses</h2>
          <p className="mt-0.5 max-w-xl text-[0.8125rem] text-ink-soft">
            Hard bounces and spam complaints are added automatically. Nothing is sent to these addresses except sign-in codes.
          </p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!add.trim()) return;
            void call(api('/admin/emails/suppressions', { method: 'POST', json: { email: add.trim() } }), 'Address blocked').then(() => {
              setAdd('');
              void refresh();
            });
          }}
        >
          <Input value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Block an address" type="email" className="h-9 w-56" aria-label="Email to block" />
          <Button size="sm" variant="line" type="submit">
            <ShieldBan className="size-3.5" /> Block
          </Button>
        </form>
      </header>
      <div className="border-b border-ink/10 px-5 py-3">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search addresses" className="h-9 max-w-xs" aria-label="Search blocked addresses" />
      </div>
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="m-5 h-24" />
      ) : !data?.length ? (
        <div className="p-5">
          <Empty icon={<ShieldBan className="size-6" />} title={q ? 'No matches' : 'No blocked addresses'}>
            {q ? 'Try another search.' : 'Connect the Resend webhook so bounces and complaints show up here.'}
          </Empty>
        </div>
      ) : (
        <Table head={['Address', 'Reason', 'Since', '']}>
          {data.map((s) => (
            <tr key={s.email}>
              <td className="font-mono text-[0.8125rem]">{s.email}</td>
              <td>
                <Badge tone={s.reason === 'complained' ? 'bad' : s.reason === 'bounced' ? 'warn' : 'neutral'}>{REASON_LABEL[s.reason] ?? statusWord(s.reason)}</Badge>
              </td>
              <td className="whitespace-nowrap text-ink-soft">{shortDate(s.createdAt)}</td>
              <td className="text-right">
                <Button
                  size="xs"
                  variant="line"
                  onClick={async () =>
                    (await confirmDialog(`Allow email to ${s.email} again? Only do this if the mailbox works now.`)) &&
                    void call(api(`/admin/emails/suppressions/${encodeURIComponent(s.email)}`, { method: 'DELETE' }), 'Address unblocked').then(refresh)
                  }
                >
                  Unblock
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}

// ---------------- Campaigns ----------------

/** Share on top, the count it stands for below. */
function Rate({ n, of }: { n: number; of: number }) {
  return (
    <>
      {pct(n, of)}
      <span className="block text-xs text-ink-soft">{num(n)} people</span>
    </>
  );
}

function Campaigns({ prefill, onPrefillUsed }: { prefill: Prefill | null; onPrefillUsed: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'campaigns'],
    queryFn: () => api<EmailCampaignDto[]>('/admin/emails/campaigns'),
    // Poll only while something is going out, for the progress counter.
    refetchInterval: (q) => (q.state.data?.some((c) => c.status === 'sending') ? 3000 : false),
  });
  const [editing, setEditing] = useState<EmailCampaignDto | 'new' | null>(prefill ? 'new' : null);
  const [start, setStart] = useState<Prefill | null>(prefill);
  const [picking, setPicking] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'campaigns'] });
  const close = () => {
    setEditing(null);
    setStart(null);
    onPrefillUsed();
  };
  const begin = (p: Prefill | null) => {
    setStart(p);
    setPicking(false);
    setEditing('new');
  };

  if (editing) return <Composer campaign={editing === 'new' ? null : editing} prefill={editing === 'new' ? start : null} onClose={close} onChanged={refresh} />;

  const duplicate = async (c: EmailCampaignDto) => {
    const r = await call(api<EmailCampaignDto>(`/admin/emails/campaigns/${c.id}/duplicate`, { method: 'POST' }), 'Copied to a new draft');
    void refresh();
    setEditing(r);
  };

  return (
    <div className="flex flex-col gap-5">
      {picking && (
        <section className="rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[0.8125rem] font-medium text-ink">Start from</p>
            <button type="button" onClick={() => setPicking(false)} aria-label="Close" className="text-ink-soft hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            <button type="button" onClick={() => begin(null)} className="flex items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-ink/20 p-4 text-left transition-colors hover:border-primary/50">
              <FilePlus2 className="size-4 text-ink-soft" />
              <span>
                <span className="block text-[0.875rem] font-medium">Blank email</span>
                <span className="text-xs text-ink-soft">Write it from scratch.</span>
              </span>
            </button>
            {CAMPAIGN_PRESETS.map((p) => (
              <button key={p.id} type="button" onClick={() => begin({ preset: p })} className="flex flex-col gap-1 rounded-[var(--radius-card)] border border-ink/10 p-4 text-left transition-colors hover:border-primary/50">
                <span className="flex items-center gap-2 text-[0.875rem] font-medium">
                  <TypeDot type={p.message.type} /> {p.label}
                </span>
                <span className="text-xs text-ink-soft">{p.hint}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="rounded-[var(--radius-card)] border border-ink/10 bg-surface">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
          <div>
            <h2 className="text-[0.9375rem] font-medium">Emails sent by hand</h2>
            <p className="mt-0.5 max-w-2xl text-[0.8125rem] text-ink-soft">One-off emails to a group: offers, updates, service notices or invitation reports. Send now or schedule.</p>
          </div>
          <Button size="sm" variant="solid" onClick={() => setPicking((v) => !v)}>
            <Plus className="size-4" /> New email
          </Button>
        </header>
        {!data && isError ? (
          <LoadError className="m-5" onRetry={refetch} />
        ) : isLoading ? (
          <Skeleton className="m-5 h-32" />
        ) : !data?.length ? (
          <div className="px-5 py-5">
            <Empty icon={<Mail className="size-6" />} title="Nothing sent yet">
              Announce a sale, tell people about a new feature, or let affected users know a bug is fixed. Tip: the mail icon next to a coupon or sale writes the first draft for you.
            </Empty>
          </div>
        ) : (
          <Table head={['Email', 'Type and audience', 'Status', 'Sent', 'Opened', 'Clicked', '']}>
            {data.map((c) => {
              const base = c.deliveredCount || c.sentCount;
              const live = c.status === 'sent' || c.status === 'sending';
              return (
                <tr key={c.id}>
                  <td className="max-w-72">
                    <p className="truncate font-medium">{c.subject}</p>
                    {c.couponCode && <p className="font-mono text-xs tracking-wide text-ink-soft">{c.couponCode}</p>}
                  </td>
                  <td className="max-w-52 whitespace-nowrap">
                    <span className="flex items-center gap-1.5">
                      <TypeDot type={c.type} /> {NOTIFICATION_TYPE_INFO[c.type]?.label ?? c.type}
                    </span>
                    <span className="block truncate text-xs text-ink-soft" title={describeAudience(c.audienceSpec)}>
                      {describeAudience(c.audienceSpec)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <Badge tone={STATUS_TONE[c.status]}>{statusLabel(c)}</Badge>
                    <span className="mt-0.5 block text-xs text-ink-soft">{c.status === 'scheduled' ? dateTime(c.scheduledAt) : shortDate(c.sentAt ?? c.scheduledAt ?? c.createdAt)}</span>
                  </td>
                  <td className="whitespace-nowrap tabular-nums">
                    {live || c.status === 'failed' ? `${num(c.sentCount)} / ${num(c.recipientCount)}` : '—'}
                    {c.whatsappSentCount + c.whatsappFailedCount > 0 && (
                      <span className="block text-xs text-ink-soft">
                        WhatsApp {num(c.whatsappSentCount)}
                        {c.whatsappFailedCount ? ` · ${num(c.whatsappFailedCount)} failed` : ''}
                      </span>
                    )}
                    {c.failedCount > 0 && <span className="block text-xs text-sindoor">{num(c.failedCount)} retrying</span>}
                    {c.bouncedCount > 0 && <span className="block text-xs text-ink-soft">{num(c.bouncedCount)} bounced</span>}
                  </td>
                  <td className="whitespace-nowrap tabular-nums">{live && base ? <Rate n={c.openedCount} of={base} /> : '—'}</td>
                  <td className="whitespace-nowrap tabular-nums">{live && base ? <Rate n={c.clickedCount} of={base} /> : '—'}</td>
                  <td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-1.5">
                      {c.status !== 'draft' && (
                        <Button size="xs" variant="line" onClick={() => void duplicate(c)} title="Copy to a new draft" aria-label="Duplicate">
                          <Copy className="size-3.5" />
                        </Button>
                      )}
                      <Button size="xs" variant="line" onClick={() => setEditing(c)}>
                        {c.status === 'draft' ? (
                          <>
                            <Pencil className="size-3.5" /> Edit
                          </>
                        ) : (
                          'View'
                        )}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </section>
    </div>
  );
}

const until = (iso: string | null) => (iso ? ` until ${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}` : '');
const productList = (codes: ProductCode[]) => (codes.length ? codes.map((c) => PRODUCTS[c]?.name ?? c).join(', ') : 'every product');

/** First draft for the "Email this offer" shortcut. The admin edits it before sending. */
function draftFromCoupon(c: CouponLite): MessageDraft {
  const off = c.kind === 'percent' ? `${c.value}% off` : `₹${c.value / 100} off`;
  return {
    ...EMPTY_MESSAGE,
    type: 'offer',
    subject: `${off} your next invitation with ${c.code}`,
    preheader: c.description || `Use code ${c.code} at checkout${until(c.endsAt)}.`,
    heading: `${off}, just for you`,
    body: `Planning a wedding, griha pravesh or birthday? Use code ${c.code} at checkout for **${off}**${until(c.endsAt)}.\n\n- Card, video and website invitations\n- Ready in about two minutes\n- Share on WhatsApp in a tap`,
    couponCode: c.code,
  };
}

function draftFromSale(s: SaleLite): MessageDraft {
  return {
    ...EMPTY_MESSAGE,
    type: 'offer',
    subject: `${s.name}: ${s.percentOff}% off`,
    preheader: `${s.percentOff}% off ${productList(s.productCodes)}${until(s.endsAt)}. No code needed.`,
    heading: `${s.name} is on`,
    body: `Get **${s.percentOff}% off** ${productList(s.productCodes)}${until(s.endsAt)}. The discount is applied automatically at checkout, no code needed.`,
  };
}

function Composer({ campaign, prefill, onClose, onChanged }: { campaign: EmailCampaignDto | null; prefill: Prefill | null; onClose: () => void; onChanged: () => void }) {
  const [saved, setSaved] = useState<EmailCampaignDto | null>(campaign);
  const [d, setD] = useState<MessageDraft>(() => (campaign ? messageFrom(campaign) : prefill?.preset ? prefill.preset.message : EMPTY_MESSAGE));
  const [aud, setAud] = useState<AudienceDraft>(() =>
    campaign
      ? audienceDraftFrom(campaign.audienceSpec)
      : prefill?.to
        ? { ...DEFAULT_AUDIENCE, segment: 'emails', emailsText: prefill.to }
        : prefill?.preset
          ? audienceDraftFrom(prefill.preset.audience)
          : DEFAULT_AUDIENCE,
  );
  const [dirty, setDirty] = useState(!campaign);
  const [busy, setBusy] = useState<'save' | 'test' | 'send' | 'delete' | 'cancel' | null>(null);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState(() => toLocalInput(new Date(Date.now() + 24 * 3600_000)));
  const [aPreview, setAPreview] = useState<AudiencePreviewDto>();
  const onPreview = useCallback((p?: AudiencePreviewDto) => setAPreview(p), []);
  const [lang, setLang] = useState<Locale>('en');
  const testTo = useTestRecipients();
  const readOnly = !!saved && saved.status !== 'draft';
  const patch = (p: Partial<MessageDraft>) => {
    setD((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };

  const { data: coupons } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => api<CouponLite[]>('/admin/coupons') });
  const { data: sales } = useQuery({ queryKey: ['admin', 'sales'], queryFn: () => api<SaleLite[]>('/admin/sales'), enabled: !!prefill?.sale });

  // "Email this offer": write the first draft once the coupon / sale has loaded.
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (prefilled || !prefill || (!prefill.coupon && !prefill.sale)) return;
    const c = prefill.coupon ? coupons?.find((x) => x.code === prefill.coupon) : undefined;
    const s = prefill.sale ? sales?.find((x) => x.id === prefill.sale) : undefined;
    if (c) setD(draftFromCoupon(c));
    else if (s) setD(draftFromSale(s));
    else return;
    setPrefilled(true);
  }, [prefill, prefilled, coupons, sales]);

  const body = () => ({ ...messageJson(d), audienceSpec: audienceJson(aud) });
  const count = aPreview?.count ?? 0;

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
      const r = await call(api<EmailCampaignDto>(saved ? `/admin/emails/campaigns/${saved.id}` : '/admin/emails/campaigns', { method: saved ? 'PUT' : 'POST', json: body() }), 'Draft saved');
      setSaved(r);
      setDirty(false);
      onChanged();
      return r;
    });

  const ensureSaved = async () => (dirty || !saved ? save() : saved);

  async function test() {
    const c = await ensureSaved();
    if (!c) return;
    await run('test', async () => {
      const r = await call(api<{ to: string }>(`/admin/emails/campaigns/${c.id}/test`, { method: 'POST', json: { to: testTo.list } }));
      toast.success(`Test sent to ${r.to}`);
    });
  }

  async function send() {
    const c = await ensureSaved();
    if (!c) return;
    const scheduledAt = when === 'later' ? fromLocalInput(at) : null;
    const consent = NOTIFICATION_TYPE_INFO[d.type].consent;
    const question = scheduledAt
      ? `Schedule “${c.subject}” for ${dateTime(scheduledAt)}? It goes to whoever is in the audience at that time (about ${num(count)} now).`
      : `Send “${c.subject}” to ${num(count)} ${count === 1 ? 'person' : 'people'} now?${consent === 'service' ? ' This is a service notice: it reaches people who turned off other emails.' : ''} This cannot be undone.`;
    if (!(await confirmDialog(question))) return;
    const r = await run('send', () =>
      call(api<EmailCampaignDto>(`/admin/emails/campaigns/${c.id}/send`, { method: 'POST', json: scheduledAt ? { scheduledAt } : {} }), scheduledAt ? 'Scheduled' : 'Sending now'),
    );
    if (!r) return;
    onChanged();
    onClose();
  }

  async function cancelSchedule() {
    if (!saved) return;
    const r = await run('cancel', () => call(api<EmailCampaignDto>(`/admin/emails/campaigns/${saved.id}/cancel`, { method: 'POST' }), 'Back to draft'));
    if (r) {
      setSaved(r);
      onChanged();
    }
  }

  async function remove() {
    if (!saved || !(await confirmDialog('Delete this draft?'))) return;
    const ok = await run('delete', () => call(api(`/admin/emails/campaigns/${saved.id}`, { method: 'DELETE' }), 'Draft deleted'));
    if (ok !== null) {
      onChanged();
      onClose();
    }
  }

  const canSave = messageValid(d) && (aud.segment !== 'emails' || aud.emailsText.includes('@'));
  const canSend = canSave && (when === 'later' ? !!at : count > 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-xs text-ink-soft hover:text-ink touch:min-h-10">
          <ArrowLeft className="size-3.5" /> All emails
        </button>
        <div className="flex items-center gap-2">
          {saved?.status === 'scheduled' && (
            <Button size="xs" variant="line" onClick={() => void cancelSchedule()} loading={busy === 'cancel'}>
              <X className="size-3.5" /> Cancel schedule
            </Button>
          )}
          {saved && <Badge tone={STATUS_TONE[saved.status]}>{readOnly ? statusLabel(saved) : dirty ? 'Unsaved changes' : 'Draft saved'}</Badge>}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,27rem)_1fr]">
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-4 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-5">
          <Group n="01" title="Type">
            <TypePicker value={d.type} onChange={(type) => patch({ type })} />
          </Group>

          <Group n="02" title="Audience">
            <ChannelPicker value={d.channel} type={d.type} disabled={readOnly} onChange={(channel) => patch({ channel })} />
            <AudiencePicker
              channel={d.channel}
              value={aud}
              onChange={(a) => {
                setAud(a);
                setDirty(true);
              }}
              type={d.type}
              disabled={readOnly}
              onPreview={onPreview}
            />
          </Group>

          <MessageFields value={d} onChange={patch} disabled={readOnly} coupons={coupons} start={3} lang={lang} onLang={setLang} />

          {!readOnly && (
            <Group n="05" title="When">
              <Segmented
                value={when}
                onChange={setWhen}
                label="When to send"
                options={[
                  { value: 'now', label: 'Send now' },
                  { value: 'later', label: 'Schedule' },
                ]}
              />
              {when === 'later' && (
                <Field label="Send at" hint="Your local time. Evenings (7–9 pm) usually get the most opens.">
                  {(id) => <DateTimePicker id={id} value={at} onChange={setAt} />}
                </Field>
              )}
            </Group>
          )}

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-4">
              <Button size="sm" variant="line" onClick={() => void save()} loading={busy === 'save'} disabled={!canSave || !dirty}>
                Save draft
              </Button>
              <Button size="sm" variant="line" onClick={() => void test()} loading={busy === 'test'} disabled={!canSave}>
                <FlaskConical className="size-3.5" /> Send me a test
              </Button>
              <Button size="sm" variant="solid" onClick={() => void send()} loading={busy === 'send'} disabled={!canSend}>
                {when === 'later' ? (
                  <>
                    <CalendarClock className="size-3.5" /> Schedule
                  </>
                ) : (
                  <>
                    <Send className="size-3.5" /> Send to {num(count)}
                  </>
                )}
              </Button>
              {saved && (
                <Button size="sm" variant="danger" onClick={() => void remove()} loading={busy === 'delete'} className="ml-auto">
                  <Trash2 className="size-3.5" /> Delete
                </Button>
              )}
              <TestRecipientsInput value={testTo.text} onChange={testTo.setText} />
            </div>
          )}
        </fieldset>

        <LivePreview draft={d} sample={aPreview?.sample} locale={lang} onLocale={setLang} />
      </div>
    </div>
  );
}
