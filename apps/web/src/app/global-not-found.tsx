import type { Metadata } from 'next';
import { NotFoundBody } from '@/components/layout/not-found-body';
import { RootDocument, rootViewport } from '@/components/layout/root-document';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };
export const viewport = rootViewport;

/**
 * Unmatched URLs anywhere on the site (the app has three root layouts, so a plain not-found.tsx
 * can't cover them all). A light page with no app header, so a 404 costs guests almost nothing.
 */
export default function GlobalNotFound() {
  return (
    <RootDocument locale="en" skipLabel="Skip to content">
      <NotFoundBody />
    </RootDocument>
  );
}
