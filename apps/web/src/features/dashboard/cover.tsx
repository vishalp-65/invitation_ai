'use client';

import { coverPageIndex, designHeight, type PublicSiteDto } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DemoMark } from '@/components/design/demo-guard';
import { DesignView, useWidth } from '@/components/design/design-view';
import { useEventDesign } from '@/features/event/use-event-design';
import type { PreviewMessage } from '@/features/site-builder/protocol';
import { api } from '@/lib/api';
import { qk, useEvent } from '@/lib/hooks';
import type { Output } from './thumb';

const loading = () => <div className="skeleton size-full !rounded-none" />;
const DesignPlayer = dynamic(() => import('@/components/design/design-player').then((m) => m.DesignPlayer), { ssr: false, loading });

interface Props {
  eventId: string;
  output: Output;
  /** Shown when the invitation can't be loaded (never the design's sample picture). */
  fallback: ReactNode;
}

/**
 * An invitation as its guests will see it: the saved card, the video playing, or the website.
 * Loaded on demand by `Thumb`: it brings the design catalogue and all card art.
 */
export function InvitationCover({ eventId, output, fallback }: Props) {
  return output === 'site' ? <SiteCover eventId={eventId} fallback={fallback} /> : <DesignCover eventId={eventId} output={output} fallback={fallback} />;
}

function DesignCover({ eventId, output, fallback }: Props & { output: 'card' | 'video' }) {
  const { data: event, isError: eventFailed } = useEvent(eventId);
  const { doc, data, photosLoading, isError } = useEventDesign(event, { output: output === 'video' ? 'video' : 'image' });
  if ((eventFailed && !event) || isError) return fallback;
  if (!event || !doc || !data || photosLoading) return loading();
  const cover = doc.pages[coverPageIndex(doc)];
  if (!cover) return fallback;
  const marked = !event.features.includes(output === 'video' ? 'video_hd' : 'image_hd');
  return (
    // Square and portrait designs are shorter than the tile: centred on their own page colour.
    <div className="pointer-events-none relative grid size-full select-none grid-cols-[minmax(0,1fr)] content-center" style={{ background: cover.bg.color, containerType: 'inline-size' }}>
      {output === 'video' ? (
        <DesignPlayer design={doc} data={data} language={event.language} quiet />
      ) : (
        <DesignView page={cover} data={data} language={event.language} height={designHeight(doc)} />
      )}
      {marked && <DemoMark />}
    </div>
  );
}

/** Width the website is laid out at (a common phone), then scaled down to the tile. */
const PHONE = 390;

/** The first screen of the invitation's website, in the same frame the website builder uses. */
function SiteCover({ eventId, fallback }: Omit<Props, 'output'>) {
  const { data, isError } = useQuery({
    queryKey: [...qk.site(eventId), 'preview'],
    queryFn: () => api<PublicSiteDto>(`/events/${eventId}/site/preview`),
  });
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const { ref, width } = useWidth<HTMLDivElement>();

  useEffect(() => {
    const onMessage = (e: MessageEvent<PreviewMessage>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'site-preview-ready') setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  useEffect(() => {
    if (!ready || !data) return;
    const message: PreviewMessage = { type: 'site-preview', data, doc: data.site, replay: 0 };
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, [ready, data]);

  if (isError && !data) return fallback;
  return (
    <div ref={ref} className="pointer-events-none relative size-full overflow-hidden" inert>
      {width > 0 && (
        <iframe
          ref={frame}
          src="/preview/site"
          title="Website preview"
          tabIndex={-1}
          className="absolute left-0 top-0 origin-top-left border-0 bg-white"
          style={{ width: PHONE, height: (PHONE * 16) / 9, transform: `scale(${width / PHONE})` }}
        />
      )}
      {!(ready && data) && <div className="skeleton absolute inset-0 !rounded-none" />}
    </div>
  );
}
