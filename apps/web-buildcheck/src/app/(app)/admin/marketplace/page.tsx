'use client';

import type { Theme } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, PageHeader } from '@/features/admin/ui';
import { LoadError } from '@/components/ui/load-error';
import { api, ApiError } from '@/lib/api';
import { Select } from '@/components/ui/select';
import { promptDialog } from '@/components/ui/confirm';

interface ReviewItem {
  t: { id: string; name: string; layout: string; theme: Theme };
  designer: string | null;
}
interface PendingDesigner {
  userId: string;
  displayName: string;
  portfolioUrl: string | null;
}
interface PrintOrder {
  id: string;
  quantity: number;
  paperType: string;
  status: string;
  shippingAddress: Record<string, string>;
}

const PAPER: Record<string, string> = { matte_300gsm: 'Matte 300 GSM', glossy_300gsm: 'Glossy 300 GSM', textured_350gsm: 'Textured 350 GSM', handmade: 'Handmade paper' };

/** Marketplace review (designers + their templates) and print fulfilment. */
export default function MarketplaceAdminPage() {
  const qc = useQueryClient();
  const templates = useQuery({ queryKey: ['admin', 'templates'], queryFn: () => api<ReviewItem[]>('/admin/templates/review') });
  const designers = useQuery({ queryKey: ['admin', 'designers'], queryFn: () => api<PendingDesigner[]>('/admin/designers/pending') });
  const prints = useQuery({ queryKey: ['admin', 'prints'], queryFn: () => api<PrintOrder[]>('/admin/print-orders') });

  const act = (p: Promise<unknown>) =>
    p.then(() => qc.invalidateQueries({ queryKey: ['admin'] })).catch((e) => toast.error(e instanceof ApiError ? e.message : 'Failed'));

  return (
    <>
      <PageHeader title="Marketplace & print" description="Approve designers and their templates, and move print orders along." />
      <div className="flex flex-col gap-10">

        <Card title="Designers waiting" pad={false}>
          <ul className="divide-y divide-ink/10 text-sm">
            {!designers.data && designers.isError && <li className="px-5 py-3"><LoadError onRetry={designers.refetch} /></li>}
            {designers.data?.map((d) => (
              <li key={d.userId} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="flex-1">
                  {d.displayName}{' '}
                  {d.portfolioUrl && (
                    <a href={d.portfolioUrl} target="_blank" rel="noopener" className="text-ink-soft underline underline-offset-4 hover:text-ink">
                      Portfolio
                    </a>
                  )}
                </span>
                <Button size="sm" onClick={() => act(api(`/admin/designers/${d.userId}/review`, { method: 'POST', json: { decision: 'approved' } }))}>
                  Approve
                </Button>
                <Button size="sm" variant="danger" onClick={() => act(api(`/admin/designers/${d.userId}/review`, { method: 'POST', json: { decision: 'rejected' } }))}>
                  Reject
                </Button>
              </li>
            ))}
            {designers.data?.length === 0 && <li className="px-5 py-4 text-ink-soft">Nobody waiting.</li>}
          </ul>
        </Card>

        <Card title="Themes to review" pad={false}>
          <ul className="divide-y divide-ink/10 text-sm">
            {!templates.data && templates.isError && <li className="px-5 py-3"><LoadError onRetry={templates.refetch} /></li>}
            {templates.data?.map(({ t, designer }) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="size-8 rounded-full" style={{ background: t.theme.palette.background }} aria-hidden />
                <span className="flex-1">
                  {t.name} <span className="text-ink-soft">({t.layout}) by {designer}</span>
                </span>
                <Button size="sm" onClick={() => act(api(`/admin/templates/${t.id}/review`, { method: 'POST', json: { decision: 'approved' } }))}>
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    const reply = await promptDialog({ title: 'Reject this design?', body: 'The designer sees your note and can fix and resubmit.', label: 'Reason for the designer', placeholder: 'Optional', multiline: true, confirmLabel: 'Reject', danger: true });
                    if (reply === null) return;
                    const note = reply.trim() || undefined;
                    void act(api(`/admin/templates/${t.id}/review`, { method: 'POST', json: { decision: 'rejected', note } }));
                  }}
                >
                  Reject
                </Button>
              </li>
            ))}
            {templates.data?.length === 0 && <li className="px-5 py-4 text-ink-soft">Nothing to review.</li>}
          </ul>
        </Card>

        <Card title="Print orders" pad={false}>
          <ul className="divide-y divide-ink/10 text-sm">
            {!prints.data && prints.isError && <li className="px-5 py-3"><LoadError onRetry={prints.refetch} /></li>}
            {prints.data?.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {o.quantity.toLocaleString('en-IN')} cards · {PAPER[o.paperType] ?? o.paperType}
                  </span>
                  <span className="block text-xs text-ink-soft">{[o.shippingAddress.name, o.shippingAddress.city, o.shippingAddress.phone].filter(Boolean).join(' · ')}</span>
                </span>
                <Select
                  aria-label="Print order status"
                  className="h-10 w-auto min-w-36 text-sm"
                  value={o.status}
                  onChange={(e) => act(api(`/admin/print-orders/${o.id}`, { method: 'PATCH', json: { status: e.target.value } }))}
                >
                  {['requested', 'quoted', 'confirmed', 'printing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                    <option key={s} value={s}>
                      {s[0]!.toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </Select>
              </li>
            ))}
            {prints.data?.length === 0 && <li className="px-5 py-4 text-ink-soft">No print orders.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
