'use client';

import type { EmailOverviewDto } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { BellRing, MailCheck, MailOpen, MousePointerClick, Send, ShieldBan, Users, Workflow } from 'lucide-react';
import { num, Skeleton, StatCard } from '@/features/admin/ui';
import { LoadError } from '@/components/ui/load-error';
import { api } from '@/lib/api';
import { AUTOMATION_PRESETS, CAMPAIGN_PRESETS, type AutomationPreset, type CampaignPreset } from './presets';
import { TypeDot } from './type-dot';

const rate = (v: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);

export function Overview({ onCampaign, onAutomation }: { onCampaign: (p: CampaignPreset) => void; onAutomation: (p: AutomationPreset) => void }) {
  const { data, isError, refetch } = useQuery({ queryKey: ['admin', 'email-overview'], queryFn: () => api<EmailOverviewDto>('/admin/emails/overview'), staleTime: 30_000 });
  return (
    <div className="flex flex-col gap-6">
      {!data && isError ? (
        <LoadError onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <StatCard tone="people" label="Reachable accounts" value={num(data.reachable)} hint="Verified email, not blocked" icon={<Users />} />
          <StatCard tone="people" label="Offers opted in" value={num(data.offersOptedIn)} hint={data.reachable ? `${((data.offersOptedIn / data.reachable) * 100).toFixed(0)}% of reachable` : undefined} icon={<BellRing />} />
          <StatCard label="Updates on" value={num(data.updatesOptedIn)} hint="Product news + invitation reports" icon={<MailCheck />} />
          <StatCard tone="waiting" label="Blocked addresses" value={num(data.suppressed)} hint="Bounced, complained or manual" icon={<ShieldBan />} />
          <StatCard tone="views" label="Sent · 30 days" value={num(data.sent30d)} hint={`${num(data.campaigns30d)} campaigns · ${num(data.automationSent30d)} automated`} icon={<Send />} />
          <StatCard tone="views" label="Open rate · 30 days" value={rate(data.openRate30d)} hint="Campaigns, unique opens" icon={<MailOpen />} />
          <StatCard tone="views" label="Click rate · 30 days" value={rate(data.clickRate30d)} hint="Campaigns, unique clicks" icon={<MousePointerClick />} />
          <StatCard label="Automations on" value={num(data.automationsActive)} hint="Checked every 15 minutes" icon={<Workflow />} />
        </div>
      )}

      <section>
        <p className="mb-2.5 text-[0.8125rem] font-medium text-ink">Send an email now</p>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {CAMPAIGN_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => onCampaign(p)} className="flex flex-col gap-1 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 text-left transition-colors hover:border-ink/30">
              <span className="flex items-center gap-2 text-[0.875rem] font-medium">
                <TypeDot type={p.message.type} /> {p.label}
              </span>
              <span className="text-xs leading-relaxed text-ink-soft">{p.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="mb-2.5 text-[0.8125rem] font-medium text-ink">Automate it</p>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {AUTOMATION_PRESETS.slice(0, 4).map((p) => (
            <button key={p.id} type="button" onClick={() => onAutomation(p)} className="flex flex-col gap-1 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4 text-left transition-colors hover:border-ink/30">
              <span className="flex items-center gap-2 text-[0.875rem] font-medium">
                <TypeDot type={p.message.type} /> {p.name}
              </span>
              <span className="text-xs leading-relaxed text-ink-soft">{p.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <p className="max-w-3xl text-xs leading-relaxed text-ink-soft">
        Offers, newsletters, tips and surveys only reach people who opted in to offers, at most one every few days. Product updates and invitation reports reach everyone who has not turned them off.
        Bug, downtime and policy notices reach every verified account, so keep them for real service news. Every email except service notices has a one-click unsubscribe.
      </p>
    </div>
  );
}
