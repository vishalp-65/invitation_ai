import { BRAND } from '@cardai/shared';
import type { MetadataRoute } from 'next';
import { POSTS, postHref } from '@/features/blog';
import { LANGUAGE_PAGES, languageHref } from '@/features/languages/content';
import { MAKER_SLUGS } from '@/features/makers/content';
import { OCCASION_SLUGS } from '@/features/occasions/routes';
import { LEGAL_SLUGS } from '@/features/legal/content';
import { POLICY } from '@/features/legal/policy';
import { hasHindi, languageAlternates, localePath } from '@/i18n/site';

const base = process.env.NEXT_PUBLIC_APP_URL ?? BRAND.url;

/** Public marketing pages only. User invites are private and stay out of the sitemap. */
export default function sitemap(): MetadataRoute.Sitemap {
  return withHindi(englishEntries());
}

/**
 * Pages with a Hindi version list both URLs, each carrying en-IN / hi-IN / x-default alternates
 * (Google reads hreflang from the sitemap as well as the page head).
 */
function withHindi(entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
  return entries.flatMap((e) => {
    const path = e.url.slice(base.length) || '/';
    if (!hasHindi(path)) return [e];
    const languages = Object.fromEntries(Object.entries(languageAlternates(path)).map(([k, v]) => [k, `${base}${v === '/' ? '/' : v}`]));
    return [
      { ...e, alternates: { languages } },
      { ...e, url: `${base}${localePath(path, 'hi')}`, priority: Math.max(0.5, (e.priority ?? 0.6) - 0.1), alternates: { languages } },
    ];
  });
}

/**
 * When each group of pages last changed in a way a reader would notice (copy, designs shown, prices).
 * Bump the date when you edit that content. A build time on every URL taught Google to ignore
 * lastmod altogether, so these must be real dates, never `new Date()`.
 */
const UPDATED = {
  home: '2026-11-29',
  templates: '2026-11-29',
  pricing: '2026-11-29',
  faq: '2026-11-22',
  occasions: '2026-11-29',
  makers: '2026-12-09',
  languages: '2026-11-22',
} as const;

function englishEntries(): MetadataRoute.Sitemap {
  const at = (k: keyof typeof UPDATED) => new Date(UPDATED[k]);
  // Blog lastmod is the post's own "updated" date, so Google re-crawls a post only when it changed.
  const latestPost = POSTS.reduce((d, p) => (p.updated > d ? p.updated : d), '1970-01-01');
  return [
    { url: `${base}/`, lastModified: at('home'), changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/templates`, lastModified: at('templates'), changeFrequency: 'weekly', priority: 0.9 },
    // /create is the app itself (client-rendered, no indexable copy), so it stays out of the sitemap.
    { url: `${base}/pricing`, lastModified: at('pricing'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/faq`, lastModified: at('faq'), changeFrequency: 'monthly', priority: 0.6 },
    ...LEGAL_SLUGS.map((slug) => ({ url: `${base}/${slug}`, lastModified: new Date(POLICY.updated), changeFrequency: 'yearly' as const, priority: 0.3 })),
    ...Object.values(OCCASION_SLUGS).map((slug) => ({
      url: `${base}/${slug}`,
      lastModified: at('occasions'),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    // Format / intent pages (invitation card maker, free invitation video...): broad, high-volume queries.
    ...MAKER_SLUGS.map((slug) => ({
      url: `${base}/${slug}`,
      lastModified: at('makers'),
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    { url: `${base}/invitation-maker`, lastModified: at('makers'), changeFrequency: 'monthly', priority: 0.7 },
    ...LANGUAGE_PAGES.map((l) => ({
      url: `${base}${languageHref(l.slug)}`,
      lastModified: at('languages'),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    { url: `${base}/blog`, lastModified: new Date(latestPost), changeFrequency: 'weekly', priority: 0.7 },
    ...POSTS.map((p) => ({
      url: `${base}${postHref(p)}`,
      lastModified: new Date(p.updated),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
