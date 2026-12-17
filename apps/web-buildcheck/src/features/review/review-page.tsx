'use client';

import type { ReviewFeedbackDto, ReviewPageDto } from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ExternalLink, MessageSquareText, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Logo } from '@/components/layout/logo';
import { Button, ButtonLink } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { Field, Input, Textarea } from '@/components/ui/field';
import { EventDesignPreview } from '@/features/event/design-preview';
import { api, ApiError } from '@/lib/api';
import { track } from '@/lib/track';
import { useL } from '@/lib/use-l';

const NAME_KEY = 'noyta:review-name';

/**
 * The family review link (no sign-in): the invitation as a watermarked preview, and two buttons,
 * "Looks good" and "Suggest a change". Made for a parent on a phone: big targets, few words.
 */
export function ReviewPage({ reviewKey }: { reviewKey: string }) {
  const L = useL();
  const qc = useQueryClient();
  const qkey = ['review', reviewKey];
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: qkey,
    queryFn: () => api<ReviewPageDto>(`/public/review?k=${encodeURIComponent(reviewKey)}`),
    // An expired link is an answer; anything else (offline, server restarting) is worth another try.
    retry: (count, e) => !(e instanceof ApiError && e.status === 404) && count < 2,
  });
  const [mode, setMode] = useState<'card' | 'video'>('card');
  const [verdict, setVerdict] = useState<'approve' | 'change' | null>(null);
  const [name, setName] = useState(() => (typeof localStorage === 'undefined' ? '' : (localStorage.getItem(NAME_KEY) ?? '')));
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const send = useMutation({
    mutationFn: () =>
      api<ReviewFeedbackDto>('/public/review/feedback', {
        method: 'POST',
        json: { key: reviewKey, name: name.trim(), verdict, ...(message.trim() ? { message: message.trim() } : {}) },
      }),
    onSuccess: (fb) => {
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {
        /* private mode */
      }
      track('review_reply', { props: { verdict: fb.verdict } });
      qc.setQueryData<ReviewPageDto>(qkey, (d) => (d ? { ...d, feedback: [fb, ...d.feedback] } : d));
      setSent(true);
      setMessage('');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : L('Could not send. Please try again.')),
  });

  if (isLoading) {
    return (
      <Shell>
        <div className="skeleton mx-auto aspect-[9/16] w-full max-w-[340px] rounded-xl" />
      </Shell>
    );
  }
  if (!data && !(error instanceof ApiError && error.status === 404)) {
    return (
      <Shell>
        <LoadError onRetry={refetch} className="mx-auto mt-10 max-w-md" />
      </Shell>
    );
  }
  if (!data) {
    return (
      <Shell>
        <div className="mx-auto max-w-md py-16 text-center">
          <h1 className="text-xl">{L('This review link is not valid any more.')}</h1>
          <p className="mt-2 text-ink-soft">{L('Ask the family member who sent it for a new link.')}</p>
        </div>
      </Shell>
    );
  }

  const { event } = data;
  const canSend = Boolean(verdict) && name.trim().length > 0 && (verdict === 'approve' || message.trim().length > 0);

  return (
    <Shell>
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,380px)_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-12">
        {/* First on phones: what is being asked, before the card itself. */}
        <div className="lg:col-start-2">
          <p className="kicker mb-3">{L('Please review')}</p>
          <h1 className="text-3xl leading-tight" lang={event.language}>
            {event.title}
          </h1>
          <p className="mt-2 text-ink-soft">{L('Check the names, dates and venue. Then tell the family if it looks good or what to change.')}</p>
        </div>
        <div className="mx-auto w-full max-w-[380px] lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div className="seg mb-3 w-full" role="radiogroup" aria-label={L('Preview')}>
            {(['card', 'video'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className="capitalize"
              >
                {m === 'card' ? L('Card') : L('Video')}
              </button>
            ))}
          </div>
          <EventDesignPreview event={event} mode={mode} photoUrls={data.photos} />
          {data.siteUrl && (
            <ButtonLink href={data.siteUrl} target="_blank" rel="noopener" variant="line" className="mt-4 w-full">
              <ExternalLink className="size-4" aria-hidden />
              {L('Open the invitation website')}
            </ButtonLink>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:col-start-2">
          {sent ? (
            <div className="rounded-[var(--radius-card)] border border-leaf/30 bg-leaf/[0.06] p-5" role="status">
              <p className="text-lg">{L('Thank you! Your reply was sent.')}</p>
              <button type="button" onClick={() => (setSent(false), setVerdict(null))} className="mt-2 text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
                {L('Send another reply')}
              </button>
            </div>
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSend) send.mutate();
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <VerdictButton on={verdict === 'approve'} onClick={() => setVerdict('approve')} icon={ThumbsUp} label={L('Looks good')} />
                <VerdictButton on={verdict === 'change'} onClick={() => setVerdict('change')} icon={MessageSquareText} label={L('Suggest a change')} />
              </div>
              {verdict && (
                <>
                  {verdict === 'change' && (
                    <Field label={L('What should change?')}>
                      {(id) => <Textarea id={id} value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={1000} placeholder={L('e.g. Spell Nani’s name as Kamla Devi')} autoFocus />}
                    </Field>
                  )}
                  {verdict === 'approve' && (
                    <Field label={L('A note (optional)')}>
                      {(id) => <Textarea id={id} value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={1000} />}
                    </Field>
                  )}
                  <Field label={L('Your name')}>
                    {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={L('e.g. Papa')} autoComplete="name" />}
                  </Field>
                  <Button type="submit" size="lg" disabled={!canSend} loading={send.isPending}>
                    {L('Send reply')}
                  </Button>
                </>
              )}
            </form>
          )}

          {data.feedback.length > 0 && (
            <section aria-labelledby="fb-h">
              <h2 id="fb-h" className="text-sm font-medium text-ink-soft">
                {L('Replies so far')}
              </h2>
              <ul className="mt-2 flex flex-col divide-y divide-ink/10 border-y border-ink/10">
                {data.feedback.slice(0, 20).map((f) => (
                  <li key={f.id} className="flex gap-3 py-3 text-sm">
                    {f.verdict === 'approve' ? <ThumbsUp className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden /> : <MessageSquareText className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />}
                    <span className="min-w-0">
                      <strong className="font-medium">{f.name}</strong> {f.verdict === 'approve' ? L('says it looks good') : L('suggested a change')}
                      {f.message && <span className="mt-0.5 block whitespace-pre-line text-ink-soft">{f.message}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="min-h-dvh bg-ivory px-4 pb-16 pt-5 sm:px-6">
      <div className="mx-auto mb-6 flex max-w-5xl items-center">
        <Logo />
      </div>
      {children}
    </main>
  );
}

function VerdictButton({ on, onClick, icon: Icon, label }: { on: boolean; onClick: () => void; icon: typeof ThumbsUp; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        'flex min-h-20 flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border px-3 py-4 text-center text-[0.95rem] transition-colors',
        on ? 'border-primary bg-primary text-on-primary' : 'border-ink/15 hover:border-ink/40',
      )}
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </button>
  );
}
