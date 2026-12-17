'use client';

import { PhotoWall } from './photo-wall';
import type { SiteDoc, SiteTier, SiteUpdateDto } from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Megaphone, Pin, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { confirmDialog } from '@/components/ui/confirm';
import { Button } from '@/components/ui/button';
import { Chip, Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { PanelGroup } from './panel-group';

type LiveSection = 'updates' | 'wishes' | 'album';

/** Warns when a feature's section is off, with a one-tap fix. */
function SectionOff({
  type,
  sections,
  showSection,
}: {
  type: LiveSection;
  sections: SiteDoc['sections'];
  showSection: (t: LiveSection) => void;
}) {
  const s = sections.find((x) => x.type === type);
  if (s && !s.hidden) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-marigold/15 px-3 py-2 text-sm">
      <span>
        {s ? 'This section is hidden on your page.' : 'This section isn’t on your page yet.'}
      </span>
      <Button size="sm" variant="line" onClick={() => showSection(type)}>
        {s ? 'Show it' : 'Add it'}
      </Button>
    </div>
  );
}

export function LivePanel({
  eventId,
  tier,
  onUpgrade,
  sections,
  showSection,
  liveUrl,
  title,
  live,
  setLive,
}: {
  eventId: string;
  tier: SiteTier;
  onUpgrade: () => void;
  sections: SiteDoc['sections'];
  showSection: (t: LiveSection) => void;
  liveUrl: string;
  title: string;
  live: boolean;
  setLive: (on: boolean) => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [pinned, setPinned] = useState(false);
  const updates = useQuery({
    queryKey: ['site', eventId, 'updates'],
    queryFn: () => api<{ items: SiteUpdateDto[] }>(`/events/${eventId}/site/updates`),
    select: (d) => d.items,
  });
  const wishes = useQuery({
    queryKey: ['site', eventId, 'wishes'],
    queryFn: () =>
      api<{
        items: Array<{
          id: string;
          name: string;
          message: string;
          hidden: boolean;
          createdAt: string;
        }>;
      }>(`/events/${eventId}/site/wishes`),
    select: (d) => d.items,
  });
  const fail = (err: unknown) =>
    err instanceof ApiError && err.requiredFeature
      ? onUpgrade()
      : toast.error((err as Error).message);
  const post = useMutation({
    mutationFn: () =>
      api(`/events/${eventId}/site/updates`, { method: 'POST', json: { text, pinned } }),
    onSuccess: () => {
      setText('');
      setPinned(false);
      toast.success('Posted. Guests see it within 30 seconds.');
      void qc.invalidateQueries({ queryKey: ['site', eventId, 'updates'] });
    },
    onError: fail,
  });

  return (
    <div className="flex flex-col gap-8">
      <PanelGroup
        title="Live updates"
        hint={
          tier === 'royale'
            ? 'Post on the day. Guests see it within 30 seconds.'
            : 'Part of Site Royale.'
        }
      >
        <SectionOff type="updates" sections={sections} showSection={showSection} />
        <Textarea
          rows={3}
          maxLength={500}
          placeholder="Baraat is leaving the hotel now! 🎺"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex items-center justify-between gap-2">
          <Chip selected={pinned} onClick={() => setPinned((p) => !p)}>
            <Pin className="mr-1 inline size-3.5" aria-hidden /> Pin to top
          </Chip>
          <Button
            onClick={() => (tier === 'royale' ? post.mutate() : onUpgrade())}
            disabled={!text.trim()}
            loading={post.isPending}
          >
            <Megaphone className="size-4" /> Post
          </Button>
        </div>
        <ul className="flex flex-col gap-2">
          {updates.data?.map((u) => (
            <li
              key={u.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-ink/10 bg-ink/[0.03] p-3"
            >
              <p className="whitespace-pre-line text-sm">
                {u.pinned && <Pin className="mr-1 inline size-3.5" aria-label="Pinned" />}
                {u.text}
              </p>
              <Button
                size="sm"
                variant="danger"
                aria-label="Delete update"
                onClick={async () => {
                  if (
                    !(await confirmDialog({
                      title: 'Delete this update?',
                      body: 'Guests no longer see it on the website.',
                      confirmLabel: 'Delete',
                      danger: true,
                    }))
                  )
                    return;
                  await api(`/events/${eventId}/site/updates/${u.id}`, { method: 'DELETE' }).then(
                    () => qc.invalidateQueries({ queryKey: ['site', eventId, 'updates'] }),
                    (err: unknown) => toast.error((err as Error).message),
                  );
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      </PanelGroup>

      <PanelGroup title="Wishes" hint="Hide anything you don’t want on the page.">
        <SectionOff type="wishes" sections={sections} showSection={showSection} />
        {wishes.data?.length ? (
          <ul className="flex flex-col gap-2">
            {wishes.data.map((w) => (
              <li
                key={w.id}
                className={`flex items-start justify-between gap-2 rounded-xl border border-ink/10 bg-ink/[0.03] p-3 ${w.hidden ? 'opacity-50' : ''}`}
              >
                <div className="text-sm">
                  <p className="whitespace-pre-line">{w.message}</p>
                  <p className="mt-1 font-medium text-ink-soft">— {w.name}</p>
                </div>
                <Button
                  size="sm"
                  variant="quiet"
                  aria-label={w.hidden ? 'Show wish' : 'Hide wish'}
                  onClick={() =>
                    api(`/events/${eventId}/site/wishes/${w.id}`, {
                      method: 'PUT',
                      json: { hidden: !w.hidden },
                    }).then(() => qc.invalidateQueries({ queryKey: ['site', eventId, 'wishes'] }))
                  }
                >
                  {w.hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">No wishes yet.</p>
        )}
      </PanelGroup>

      <PanelGroup
        title="Wedding-day mode"
        hint="On function days your page leads with what’s happening now and next, Watch live, Share photos and Directions (Site Premium)."
      >
        <Chip selected={live} onClick={() => setLive(!live)}>
          {live ? 'On' : 'Off'}
        </Chip>
      </PanelGroup>

      <PanelGroup
        title="Photo wall"
        hint="Guests share photos from the venue. Each one shows on your page only after you approve it (Site Premium)."
      >
        <SectionOff type="album" sections={sections} showSection={showSection} />
        <PhotoWall eventId={eventId} liveUrl={liveUrl} title={title} />
      </PanelGroup>
    </div>
  );
}
