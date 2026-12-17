'use client';

import { SITE_DESIGNS, visibleDesigns } from '@cardai/shared';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useMemo, type CSSProperties } from 'react';
import { DesignPoster } from '@/components/invite/design-poster';
import GlassyCarousel, { type GlassyCarouselItem } from '@/components/ui/glassy-coverflow-carousel';
import { googleFontsHref } from '@/features/site/theme';
import { useLazyStylesheet } from '@/lib/lazy-stylesheet';
import { useDesignVisibility } from '@/lib/offers';
import { occasionForSiteDesign } from '@/lib/design-match';

/** Maps the carousel's theme roles onto Noyta's tokens, so it follows light / dark with the site. */
const THEME = {
  '--carousel-background': 'transparent',
  '--color-foreground': 'var(--color-ink)',
  '--color-card': 'var(--color-surface)',
  '--color-card-foreground': 'var(--color-ink)',
  '--color-muted-foreground': 'var(--color-ink-soft)',
  '--color-border': 'var(--color-hairline)',
  '--color-primary-foreground': 'var(--color-on-primary)',
  '--carousel-shadow-color': 'var(--color-night)',
  '--carousel-font-body': 'var(--font-sans)',
  '--carousel-font-display': 'var(--font-display)',
  height: 'min(100svh, 860px)',
} as CSSProperties;

function Hint({ hi }: { hi: boolean }) {
  return hi ? (
    <>
      <span>खींचकर देखें</span>
      <span className="gc-hint-separator">या</span>
      <ArrowLeft size={12} />
      <ArrowRight size={12} />
    </>
  ) : (
    <>
      <span>Drag to explore</span>
      <span className="gc-hint-separator">or</span>
      <ArrowLeft size={12} />
      <ArrowRight size={12} />
      <span>to browse</span>
    </>
  );
}

/** The cinematic video / website designs, each drawn live from its painted scene. */
export function VideoDesignCoverflow({ hi, className }: { hi: boolean; className?: string }) {
  const visibility = useDesignVisibility();
  // Admin can drop a pack from these demos (Designs page) or feature it first.
  const designs = useMemo(() => visibleDesigns(SITE_DESIGNS, visibility, 'showcase'), [visibility]);
  const items = useMemo<GlassyCarouselItem[]>(
    () =>
      designs.map((d) => ({
        id: d.id,
        title: d.name,
        subtitle: `${d.region} · ${hi ? 'वीडियो + वेबसाइट' : 'Video + website'}${d.isNew ? (hi ? ' · नया' : ' · New') : ''}`,
        description: hi
          ? `${d.blurb}। 9:16 वीडियो, WhatsApp पर 16 MB से कम, और यही डिज़ाइन आपकी निमंत्रण वेबसाइट पर।`
          : `${d.blurb}. A 9:16 video under 16 MB for WhatsApp, and the same design as your invitation website.`,
        media: <DesignPoster design={d} still />,
        preview: <DesignPoster design={d} />,
        // Straight into the wizard with this design kept for the video and website.
        href: `/create?type=${occasionForSiteDesign(d)}&site=${d.id}`,
        linkLabel: hi ? 'वीडियो निमंत्रण बनाएँ' : 'Make a video invite',
        badge: hi ? 'चलाकर देखें' : 'Play preview',
      })),
    [hi, designs],
  );
  // Each design's own lettering; the browser only downloads the faces the visible cards use.
  const fonts = useMemo(() => googleFontsHref(designs.flatMap((d) => [d.fonts.script, d.fonts.body])), [designs]);
  // Far below the fold: loaded after first paint, never as a render-blocking <link>.
  useLazyStylesheet(fonts);

  return (
    <>
      <GlassyCarousel
        items={items}
        layout="poster"
        posterRatio={16 / 9}
        initialIndex={1}
        label={hi ? 'वीडियो निमंत्रण डिज़ाइन' : 'Video invitation designs'}
        hint={<Hint hi={hi} />}
        className={className}
        style={THEME}
      />
    </>
  );
}
