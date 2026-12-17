'use client';

import { whatsappShareUrl, type EventDto, type ReviewFeedbackDto, type ReviewLinkDto } from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2Off, MessageSquareText, RefreshCw, ThumbsUp, Users2 } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { api, ApiError } from '@/lib/api';
import { copyText } from '@/lib/copy-text';
import { track } from '@/lib/track';
import { useL } from '@/lib/use-l';
import { Panel } from './panel-ui';

/**
 * "Send the preview to Papa and Mummy": one no-login link where family approve the invitation or
 * ask for a change, before it goes to guests. Their replies show here.
 */
export function FamilyReview({ event }: { event: EventDto }) {
  const L = useL();
  const qc = useQueryClient();
  const linkKey = ['events', event.id, 'review'];
  const fbKey = ['events', event.id, 'review', 'feedback'];
  const link = useQuery({ queryKey: linkKey, queryFn: () => api<ReviewLinkDto>(`/events/${event.id}/review`) });
  const feedback = useQuery({
    queryKey: fbKey,
    queryFn: () => api<{ items: ReviewFeedbackDto[] }>(`/events/${event.id}/review/feedback`),
    select: (d) => d.items,
    enabled: Boolean(link.data?.url),
    refetchInterval: 60_000,
  });
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : L('Something went wrong'));
  const open = useMutation({
    mutationFn: (reset: boolean) => api<ReviewLinkDto>(`/events/${event.id}/review`, { method: 'POST', json: { reset } }),
    onSuccess: (d) => qc.setQueryData(linkKey, d),
    onError: fail,
  });
  const close = useMutation({
    mutationFn: () => api<ReviewLinkDto>(`/events/${event.id}/review`, { method: 'DELETE' }),
    onSuccess: (d) => qc.setQueryData(linkKey, d),
    onError: fail,
  });

  const message = (url: string) => L('Please check our invitation before we send it to guests: {url} . Tap “Looks good” or tell us what to change.', { url });
  const sendOnWhatsApp = async () => {
    const url = link.data?.url ?? (await open.mutateAsync(false)).url;
    if (!url) return;
    track('review_link', { props: { via: 'whatsapp' } });
    window.open(whatsappShareUrl(message(url)), '_blank', 'noopener');
  };
  const copy = async () => {
    const url = link.data?.url ?? (await open.mutateAsync(false)).url;
    if (!url) return;
    if (!(await copyText(url))) return;
    track('review_link', { props: { via: 'copy' } });
    toast.success(L('Link copied'));
  };

  // The dashboard checklist links here (#family-review): bring the panel into view once it is drawn.
  useEffect(() => {
    if (window.location.hash === '#family-review') document.getElementById('family-review')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const items = feedback.data ?? [];
  const approvals = items.filter((f) => f.verdict === 'approve').length;
  const changes = items.length - approvals;

  return (
    <Panel
      title={L('Ask family to review')}
      description={L('Send a preview to Papa, Mummy or anyone in the family. They can say “looks good” or suggest a change, without signing in.')}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button className="max-sm:h-auto max-sm:min-h-10 max-sm:whitespace-normal max-sm:py-2" onClick={() => void sendOnWhatsApp()} loading={open.isPending && !link.data?.url}>
          <WhatsAppIcon className="size-4" />
          {L('Send for review on WhatsApp')}
        </Button>
        <Button variant="line" onClick={() => void copy()} aria-label={L('Copy review link')}>
          <Copy className="size-4" aria-hidden />
          {L('Copy link')}
        </Button>
      </div>

      {link.data?.url && (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <ThumbsUp className="size-4 text-leaf" aria-hidden /> {L('{n} looks good', { n: approvals })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageSquareText className="size-4 text-gold" aria-hidden /> {L('{n} changes asked', { n: changes })}
            </span>
          </div>
          {items.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-ink-soft">
              <Users2 className="size-4" aria-hidden />
              {L('No replies yet. They will show here.')}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-ink/10 border-y border-ink/10">
              {items.slice(0, 30).map((f) => (
                <li key={f.id} className="flex gap-3 py-3 text-sm">
                  {f.verdict === 'approve' ? <ThumbsUp className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden /> : <MessageSquareText className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />}
                  <span className="min-w-0 flex-1">
                    <strong className="font-medium">{f.name}</strong> {f.verdict === 'approve' ? L('says it looks good') : L('suggested a change')}
                    {f.message && <span className="mt-0.5 block whitespace-pre-line text-ink-soft">{f.message}</span>}
                  </span>
                  <time className="shrink-0 text-xs text-ink-soft" dateTime={f.createdAt}>
                    {new Date(f.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                  </time>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
            <button type="button" onClick={() => open.mutate(true)} className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-ink hover:underline touch:min-h-10">
              <RefreshCw className="size-3.5" aria-hidden /> {L('New link (the old one stops working)')}
            </button>
            <button type="button" onClick={() => close.mutate()} className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-ink hover:underline touch:min-h-10">
              <Link2Off className="size-3.5" aria-hidden /> {L('Turn off the review link')}
            </button>
          </div>
        </>
      )}
    </Panel>
  );
}
