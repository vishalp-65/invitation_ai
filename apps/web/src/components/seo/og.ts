import { BRAND } from '@cardai/shared';

/**
 * The site-wide link preview from `app/opengraph-image.tsx`. A page that sets its own `openGraph` or
 * `twitter` object replaces the layout's (Next does not merge them), which also drops the file-based
 * image, so pages without their own opengraph-image must list this one explicitly.
 */
export const DEFAULT_OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  type: 'image/png',
  alt: `${BRAND.name}: wedding and festival invitations as a card, video and RSVP website`,
};
