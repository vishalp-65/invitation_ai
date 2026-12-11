'use client';

import type { RenderDto } from '@cardai/shared';
import { useEffect, useRef } from 'react';

type Seen = { at: number; progress: number };
const firstSeen = new Map<string, Seen>();

/**
 * Rough seconds left for a running render, from how fast its progress moved since this page first
 * saw it. Null until there is enough to go on (a few seconds and a few percent), so the page never
 * shows a wild guess.
 */
export function renderEta(r: RenderDto | undefined, now = Date.now()): number | null {
  if (!r || r.status !== 'processing') return null;
  const seen = firstSeen.get(r.id);
  if (!seen) {
    firstSeen.set(r.id, { at: now, progress: r.progress });
    return null;
  }
  const moved = r.progress - seen.progress;
  const elapsed = (now - seen.at) / 1000;
  if (moved < 3 || elapsed < 4) return null;
  return Math.max(5, Math.round(((100 - r.progress) * elapsed) / moved));
}

/** "about 40 sec" / "about 3 min": rounded so it doesn't tick every poll. */
export function etaParts(sec: number): { unit: 'sec' | 'min'; n: number } {
  return sec < 60 ? { unit: 'sec', n: Math.max(5, Math.round(sec / 5) * 5) } : { unit: 'min', n: Math.round(sec / 60) };
}

/**
 * A file finished while the tab was in the background: mark the tab title ("✓ Ready · …") until the
 * person comes back, and show a system notification if they already allowed them (never asks).
 */
export function useReadyAlert(renders: RenderDto[] | undefined, message: string) {
  const busy = useRef(new Set<string>());
  useEffect(() => {
    if (!renders) return;
    const finished: RenderDto[] = [];
    for (const r of renders) {
      if (r.status === 'queued' || r.status === 'processing') busy.current.add(r.id);
      else if (busy.current.delete(r.id) && r.status === 'completed' && !r.preview) finished.push(r);
    }
    if (!finished.length || !document.hidden) return;
    const title = document.title;
    document.title = `✓ ${message} · ${title}`;
    const back = () => {
      if (document.hidden) return;
      document.title = title;
      document.removeEventListener('visibilitychange', back);
    };
    document.addEventListener('visibilitychange', back);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(message, { icon: '/icons/icon-192.png', tag: `render-${finished[0]!.id}` });
      } catch {
        /* some mobile browsers only allow notifications from a service worker */
      }
    }
  }, [renders, message]);
}
