'use client';

import { buildDesign, type EventDto } from '@cardai/shared';
import { Brush } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { DemoGuard } from '@/components/design/demo-guard';
import { DesignView } from '@/components/design/design-view';
import { qrOnCover, useDesignData } from '@/features/editor/use-event-data';
import { useTemplate } from '@/lib/template-hooks';
import { useEventMedia } from './use-event-props';

const DesignPlayer = dynamic(
  () => import('@/components/design/design-player').then((m) => m.DesignPlayer),
  {
    ssr: false,
    loading: () => <div className="skeleton aspect-[9/16] w-full rounded-xl" />,
  },
);

/**
 * The event's card exactly as the editor saved it (or the template's layout), plus its video.
 * `templateId`: a design being tried on (not saved yet) shown in place of the saved one.
 * Unpaid invitations show it as a watermarked demo; files are only made on share / download.
 */
export function EventDesignPreview({
  event,
  mode,
  templateId,
}: {
  event: EventDto;
  mode: 'card' | 'video';
  templateId?: string;
}) {
  const t = useTranslations('event');
  const trying = Boolean(templateId && templateId !== event.templateId);
  const { data: template } = useTemplate(
    event.design && !trying ? undefined : trying ? templateId : event.templateId,
  );
  const marked = !event.features.includes(mode === 'video' ? 'video_hd' : 'image_hd');
  const { data: media } = useEventMedia(event.id);
  const photos = useMemo(
    () =>
      event.settings.photoAssetIds
        .map((id) => media?.find((m) => m.id === id)?.url)
        .filter((u): u is string => Boolean(u)),
    [event.settings.photoAssetIds, media],
  );
  const raw = useDesignData(event, photos, mode === 'video' ? 'video' : 'image');
  const doc = useMemo(() => {
    if (event.design && !trying) return event.design;
    return template && raw
      ? buildDesign({
          template,
          data: raw,
          language: event.language,
          eventType: event.type,
          community: event.community,
        })
      : null;
  }, [event, template, raw, trying]);
  const data = useMemo(() => qrOnCover(raw, doc), [raw, doc]);
  const [page, setPage] = useState(0);
  if (!doc || !data) return <div className="skeleton aspect-[9/16] w-full rounded-xl" />;
  const current = Math.min(page, doc.pages.length - 1);

  return (
    <div>
      {mode === 'video' ? (
        <DemoGuard marked={marked} interactive className="overflow-hidden rounded-xl">
          <DesignPlayer design={doc} data={data} language={event.language} />
        </DemoGuard>
      ) : trying ? (
        // A design being tried is not saved yet: the editor would open the saved one, so no link.
        <DemoGuard marked={marked} className="overflow-hidden rounded-xl">
          <DesignView page={doc.pages[current]!} data={data} language={event.language} />
        </DemoGuard>
      ) : (
        <Link
          href={`/editor/${event.id}`}
          className="group relative block overflow-hidden rounded-xl"
          aria-label={t('editTheCard')}
        >
          <DemoGuard marked={marked}>
            <DesignView page={doc.pages[current]!} data={data} language={event.language} />
          </DemoGuard>
          <span className="absolute inset-x-3 bottom-3 flex h-11 items-center justify-center gap-2 rounded-lg bg-surface/95 font-medium text-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Brush className="size-4" /> {t('editTheCard')}
          </span>
        </Link>
      )}
      {mode === 'card' && doc.pages.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2">
          {doc.pages.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPage(i)}
              aria-label={`Page ${i + 1}`}
              aria-current={i === current}
              className="size-3 rounded-full bg-line aria-[current=true]:bg-primary"
            />
          ))}
        </div>
      )}
    </div>
  );
}
