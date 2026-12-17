'use client';

import { buildDesign, type DesignData, type DesignDoc, type EventDto } from '@cardai/shared';
import { useMemo } from 'react';
import { qrOnCover, useDesignData } from '@/features/editor/use-event-data';
import { useTemplate } from '@/lib/template-hooks';
import { useEventMedia } from './use-event-media';

/**
 * What an invitation's card or video draws: the design as the editor saved it (or the template's
 * layout) and the host's own names, dates, venues and photos.
 */
export function useEventDesign(
  event: EventDto | undefined,
  {
    output,
    templateId,
    photoUrls,
  }: {
    output: 'image' | 'video';
    /** A design being tried on (not saved yet), shown in place of the saved one. */
    templateId?: string;
    /** Photos already resolved (pages with no signed-in media API). */
    photoUrls?: string[];
  },
): {
  doc: DesignDoc | null;
  data: DesignData | null;
  /** The host's photos are still on their way (the design shows its empty frames until then). */
  photosLoading: boolean;
  isError: boolean;
  refetch: () => unknown;
} {
  const trying = Boolean(templateId && templateId !== event?.templateId);
  const { data: template, isError, refetch } = useTemplate(
    event?.design && !trying ? undefined : trying ? templateId : event?.templateId,
  );
  const photoIds = event?.settings.photoAssetIds;
  const { data: media, isLoading: photosLoading } = useEventMedia(event?.id ?? '', !photoUrls && Boolean(photoIds?.length));
  const photos = useMemo(
    () =>
      photoUrls ??
      (photoIds ?? [])
        .map((id) => media?.find((m) => m.id === id)?.url)
        .filter((u): u is string => Boolean(u)),
    [photoIds, media, photoUrls],
  );
  const raw = useDesignData(event, photos, output);
  const doc = useMemo(() => {
    if (!event) return null;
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
  return { doc, data, photosLoading, isError: isError && !template && !doc, refetch };
}
