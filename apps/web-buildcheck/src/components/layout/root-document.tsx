import { BRAND } from '@cardai/shared';
import { SpeedInsights } from '@vercel/speed-insights/next';
import type { Metadata, Viewport } from 'next';
import { Instrument_Sans, JetBrains_Mono, Noto_Sans_Devanagari } from 'next/font/google';
import type { ReactNode } from 'react';
import { ErrorReporter } from '@/components/error-reporter';
import { LITE_BOOT_SCRIPT } from '@/lib/perf-boot';
import { THEME_BOOT_SCRIPT } from '@/lib/theme-boot';
import '@/styles/globals.css';

/**
 * The <html> shell shared by the three root layouts:
 * - app/(site)/[locale]: marketing pages, language from the URL so they can be built ahead of time;
 * - app/(app): dashboard, editor, sign-in, create — language from the cookie;
 * - app/(guest): invitation websites and short links — lean, no app providers.
 * Moving between groups is a full page load (each has its own root layout).
 */

/** Instrument Sans for UI and body text; Noto Sans Devanagari picks up Hindi and Marathi. */
// No width axis any more (nothing uses font-stretch), so the font file is smaller.
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument', display: 'swap' });
// Not preloaded: at ~117 KB it was the biggest download on English pages. Its unicode-range means
// the browser still fetches it as soon as Hindi / Marathi text (or ₹) is on screen. Pages in other
// languages use the device's own Devanagari font instead (see --font-deva in globals.css).
const deva = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-deva', display: 'swap', preload: false });
/** Mono for section labels, numbers and small meta text. */
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400'], variable: '--font-jetbrains', display: 'swap' });

// Not on a local machine (localhost is a secure context): there `next dev` would be served stale chunks.
const SW_BOOT_SCRIPT = `if('serviceWorker'in navigator&&isSecureContext&&!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$|\\.localhost$/.test(location.hostname))addEventListener('load',function(){setTimeout(function(){navigator.serviceWorker.register('/sw.js').catch(function(){})},4000)})`;

export const rootMetadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? BRAND.url),
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description:
    'Create premium wedding, griha pravesh, birthday and puja invitations in minutes: a designer card, WhatsApp video and RSVP website in Hindi and 11 more Indian languages. Preview free.',
  applicationName: BRAND.name,
  keywords: [
    'Noyta', 'invitation card maker', 'card invitation making', 'invite card making', 'invitation card maker free',
    'invitation card image free', 'invitation video free', 'video invitation maker', 'wedding card maker', 'wedding invitation maker',
    'shaadi card', 'shadi card maker', 'shaadi video invitation', 'birthday invitation card', 'birthday invitation video',
    'griha pravesh invitation card', 'e invite', 'e invitation card', 'digital invitation', 'wedding website', 'RSVP website',
    'Hindi wedding card', 'WhatsApp video invitation',
  ],
  category: 'design',
  // Google wants favicons in multiples of 48px; listing them explicitly (plus the SVG) beats relying on auto-discovery.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icons/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icons/favicon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-icon', sizes: '180x180', type: 'image/png' }],
  },
  // og:title / og:description fall back to each page's title and description; og:image comes
  // from app/opengraph-image.tsx, and Twitter reuses it.
  openGraph: { siteName: BRAND.name, type: 'website', locale: 'en_IN', alternateLocale: ['hi_IN'] },
  twitter: { card: 'summary_large_image' },
};

export const rootViewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAFAFA' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
  // Tells browsers with forced "dark mode for websites" (Samsung Internet, Chrome auto-dark) that
  // the site handles dark itself, so they don't invert our light theme or the templates.
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
  // Without "cover", iOS reports every env(safe-area-inset-*) as 0, so the bottom bars, sheets and
  // docks that pad for the home indicator sat on it (Safari with its toolbar hidden, and the
  // home-screen app). Side insets in landscape are handled on <body> in globals.css.
  viewportFit: 'cover',
};

export function RootDocument({ locale, skipLabel, guest, children }: { locale: string; skipLabel: string; guest?: boolean; children: ReactNode }) {
  return (
    <html lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'} className={`${instrument.variable} ${deva.variable} ${mono.variable}${guest ? ' guest-ui' : ''}`} data-theme="dark" suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- this is the root layout's <html>, shared by three root layouts */}
      <head>
        {/* Sets data-theme before first paint (no flash of the wrong theme). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {/* Marks low-end devices (data-perf="lite") so heavy effects can be skipped from first paint. */}
        <script dangerouslySetInnerHTML={{ __html: LITE_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="fixed left-3 top-3 z-[100] -translate-y-20 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-transform focus:translate-y-0"
        >
          {skipLabel}
        </a>
        <ErrorReporter />
        {children}
        {/* Vercel Web Analytics is off for this project (its script 404s); first-party tracking covers it. */}
        <SpeedInsights />
        {/* Production only: the service worker (public/sw.js) caches build files, thumbnails and
            fonts for fast repeat visits. Registered well after load so it never competes with the page. */}
        {process.env.NODE_ENV === 'production' && <script dangerouslySetInnerHTML={{ __html: SW_BOOT_SCRIPT }} />}
      </body>
    </html>
  );
}
