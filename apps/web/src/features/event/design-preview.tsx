'use client';

import { buildDesign, designHeight, type EventDto } from '@cardai/shared';
import { Brush } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { LoadError } from '@/components/ui/load-error';
import { DemoGuard } from '@/components/design/demo-guard';
import { DesignView } from '@/components/design/design-view';
import { PagerDots, PageSwiper } from '@/components/ui/page-swiper';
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
  photoUrls,
}: {
  event: EventDto;
  mode: 'card' | 'video';
  templateId?: string;
  /** Photos already resolved (the family review page, which has no signed-in media API). Also makes the preview read-only. */
  photoUrls?: string[];
}) {
  const t = useTranslations('event');
  const trying = Boolean(templateId && templateId !== event.templateId);
  const { data: template, isError, refetch } = useTemplate(
    event.design && !trying ? undefined : trying ? templateId : event.templateId,
  );
  const marked = !event.features.includes(mode === 'video' ? 'video_hd' : 'image_hd');
  const { data: media } = useEventMedia(event.id, !photoUrls);
  const photos = useMemo(
    () =>
      photoUrls ??
      event.settings.photoAssetIds
        .map((id) => media?.find((m) => m.id === id)?.url)
        .filter((u): u is string => Boolean(u)),
    [event.settings.photoAssetIds, media, photoUrls],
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
  if (isError && !template && !doc) return <LoadError onRetry={refetch} />;
  if (!doc || !data) return <div className="skeleton aspect-[9/16] w-full rounded-xl" />;
  const current = Math.min(page, doc.pages.length - 1);

  return (
    <div>
      {mode === 'video' ? (
        <DemoGuard marked={marked} interactive className="overflow-hidden rounded-xl">
          <DesignPlayer design={doc} data={data} language={event.language} />
        </DemoGuard>
      ) : (
        // Swipe between pages. A design being tried is not saved yet: the editor would open the
        // saved one, so only the saved design links to the editor.
        <PageSwiper
          items={doc.pages}
          index={current}
          onIndexChange={setPage}
          getKey={(p) => p.id}
          label="Pages"
          className="rounded-xl"
          placeholder={<div className="skeleton aspect-[9/16] w-full rounded-xl" />}
          render={(p) =>
            trying || photoUrls ? (
              <DemoGuard marked={marked} className="overflow-hidden rounded-xl">
                <DesignView page={p} data={data} language={event.language} height={designHeight(doc)} />
              </DemoGuard>
            ) : (
              <Link href={`/editor/${event.id}`} className="group relative block overflow-hidden rounded-xl" aria-label={t('editTheCard')} draggable={false}>
                <DemoGuard marked={marked}>
                  <DesignView page={p} data={data} language={event.language} height={designHeight(doc)} />
                </DemoGuard>
                {/* Touch screens can't hover: a small always-on pill. Mouse screens: a bar on hover. */}
                <span className="absolute left-3 top-3 flex h-9 items-center gap-1.5 rounded-full bg-surface/95 px-3 text-sm font-medium text-ink can-hover:inset-x-3 can-hover:bottom-3 can-hover:top-auto can-hover:h-11 can-hover:justify-center can-hover:rounded-lg can-hover:opacity-0 can-hover:transition-opacity can-hover:group-hover:opacity-100 can-hover:group-focus-visible:opacity-100">
                  <Brush className="size-4" aria-hidden /> {t('editTheCard')}
                </span>
              </Link>
            )
          }
        />
      )}
      {mode === 'card' && (
        <div className="mt-2">
          <PagerDots count={doc.pages.length} index={current} onSelect={setPage} label={(i) => `Page ${i + 1} of ${doc.pages.length}`} />
        </div>
      )}
    </div>
  );
}
