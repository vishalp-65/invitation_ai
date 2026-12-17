'use client';

import type { MediaAssetDto } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { qk } from '@/lib/hooks';

export function useEventMedia(eventId: string, enabled = true) {
  return useQuery({
    queryKey: qk.media(eventId),
    queryFn: () => api<{ items: MediaAssetDto[] }>(`/events/${eventId}/media`),
    select: (d) => d.items,
    enabled: enabled && Boolean(eventId),
  });
}
