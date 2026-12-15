import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const apiUrl = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';
const storageUrl = process.env.STORAGE_PUBLIC_URL ?? 'http://localhost:9000/cardai';
const storageOrigin = new URL(storageUrl).origin;
// Reads come from the CDN host (`*.cdn.digitaloceanspaces.com`), direct uploads go to the plain bucket host.
const storageUploadOrigin = storageOrigin.replace('.cdn.', '.');
// Photo and song uploads go straight to the API origin (set API_PUBLIC_URL here too, e.g. https://api.noyta.in).
const apiOrigin = new URL(process.env.API_PUBLIC_URL ?? apiUrl).origin;
const isDev = process.env.NODE_ENV !== 'production';

/**
 * Enforced now: who may frame us (only ourselves: the site builder previews /preview/site in an
 * iframe), plus no plugins and no <base> hijacking. These can't break any feature.
 */
const enforcedCsp = ["frame-ancestors 'self'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"].join('; ');

/**
 * The full policy runs in report-only mode first: violations show in the browser console without
 * blocking anything. Once a week of real traffic shows none, move it into the enforced header.
 * Third parties: Google sign-in, Razorpay Checkout, YouTube and Google Maps embeds on invitation
 * sites, Google Fonts, and the storage bucket (images, music, direct uploads).
 */
const reportOnlyCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://accounts.google.com https://checkout.razorpay.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  `media-src 'self' blob: ${storageOrigin}`,
  `connect-src 'self' ${storageOrigin} ${storageUploadOrigin} ${apiOrigin} https://accounts.google.com https://*.razorpay.com${isDev ? ' ws: http://localhost:*' : ''}`,
  "frame-src 'self' https://accounts.google.com https://*.razorpay.com https://www.youtube-nocookie.com https://www.youtube.com https://www.google.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join('; ');

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  // Remotion layouts are shipped as TypeScript source from the monorepo.
  transpilePackages: ['@cardai/templates'],
  poweredByHeader: false,
  // Three root layouts (site / app / guest), so unmatched URLs need one 404 page of their own.
  experimental: { globalNotFound: true },
  images: {
    // Serve AVIF/WebP to browsers that take them (card renders shrink a lot).
    formats: ['image/avif', 'image/webp'],
    // Optimised thumbnails stay cached a day (the source files keep their names when they change).
    minimumCacheTTL: 86400,
    remotePatterns: [new URL(`${storageUrl}/**`)],
  },
  // Same-origin API: cookies stay first-party and no CORS preflight on every call.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Clickjacking: older browsers read X-Frame-Options, newer ones frame-ancestors.
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: enforcedCsp },
          { key: 'Content-Security-Policy-Report-Only', value: reportOnlyCsp },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Camera: the check-in page scans guests' QR passes. Microphone: voice input when creating.
          { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(), microphone=(self)' },
        ],
      },
      {
        // Painted art library: the video/image renderer (another origin) loads it with CORS, and
        // the files never change in place (new art gets a new name), so they cache for a year.
        source: '/art/:file*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      // Design thumbnails, landing shots, OG scenes, icons and brand marks: Next serves public files
      // with max-age=0, so phones re-checked every thumbnail on every visit. They keep their names
      // when re-rendered, so a day fresh then a week of serve-while-refreshing (not immutable).
      ...['/showcase/:file*', '/landing/:file*', '/og-scenes/:file*', '/icons/:file*', '/brand/:file*', '/video/:file*'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      })),
      {
        // The service worker must always be re-checked so an update (or the kill switch) lands at once.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(config);
