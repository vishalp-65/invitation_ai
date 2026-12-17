'use client';

import { BUILTIN_TEMPLATES, designDataFrom, sampleInviteProps, type DesignData, type DesignPage } from '@cardai/shared';
import { DesignView } from '@/components/design/design-view';

let sample: DesignData | null = null;
/** Sample wedding details for live thumbnails of admin-published templates (built once). */
function sampleDesignData(): DesignData {
  if (sample) return sample;
  const s = sampleInviteProps(BUILTIN_TEMPLATES[0]!, 'en');
  sample = designDataFrom({
    content: s.content,
    functions: s.functions.map((f, i) => ({ name: f.name, startsAt: `2026-12-${12 + i}T19:00:00+05:30`, venueName: f.venue, venueAddress: f.address ?? undefined })),
    language: 'en',
    eventType: s.eventType,
  });
  return sample;
}

/** A template's cover page drawn live. Loaded on demand: it brings the design catalogue and all card art. */
export function LiveCover({ page }: { page: DesignPage }) {
  return <DesignView page={page} data={sampleDesignData()} language="en" lazy />;
}
