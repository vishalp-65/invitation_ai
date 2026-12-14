'use client';

import { useEffect } from 'react';

/**
 * Adds a stylesheet after the page has painted, instead of a <link> in the server HTML: a
 * `<link rel="stylesheet">` there holds back the whole first paint until it downloads, and on a
 * phone that's an extra connection to fonts.googleapis.com before anything shows. For decorative
 * faces lower down (design previews); text shows in the fallback face until it arrives (display=swap).
 * Each href is added once and kept, so later pages reuse it.
 */
export function useLazyStylesheet(href: string | null | undefined) {
  useEffect(() => {
    if (!href) return;
    const add = () => {
      if ([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].some((l) => l.href === href)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(add, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(add, 200);
    return () => clearTimeout(t);
  }, [href]);
}
