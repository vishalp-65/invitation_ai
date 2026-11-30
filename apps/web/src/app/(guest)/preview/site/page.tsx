'use client';

import type { PublicSiteDto, SiteDoc } from '@cardai/shared';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { SiteRenderer } from '@/features/site/site-renderer';
import type { PhotoMode, PreviewMessage } from '@/features/site-builder/protocol';

// The on-page editor loads only when the builder turns editing on.
const CanvasEditor = dynamic(() => import('@/features/site-builder/canvas-editor').then((m) => m.CanvasEditor), { ssr: false });

/**
 * Builder preview, loaded in an <iframe> so the page gets a real phone-width viewport
 * (media queries, fixed layers and scroll animations behave exactly like on a guest's phone).
 * The builder posts the data + live document; nothing is fetched here. In edit mode the
 * canvas editor sits on top for direct editing.
 */
export default function SitePreviewFrame() {
  const [state, setState] = useState<{ data: PublicSiteDto; doc: SiteDoc; replay: number } | null>(null);
  const [editor, setEditor] = useState<{ on: boolean; key: string | null; section: string | null; photoMode: PhotoMode }>({ on: false, key: null, section: null, photoMode: 'adjust' });
  const [typeKey, setTypeKey] = useState<{ key: string; n: number } | null>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent<PreviewMessage>) => {
      if (e.origin !== window.location.origin) return;
      const m = e.data;
      // The builder sends `data` only when it changed.
      if (m?.type === 'site-preview') setState((s) => (m.data || s ? { data: m.data ?? s!.data, doc: m.doc, replay: m.replay } : s));
      if (m?.type === 'site-editor') setEditor({ on: m.on, key: m.key, section: m.section, photoMode: m.photoMode });
      if (m?.type === 'site-type') setTypeKey((t) => ({ key: m.key, n: (t?.n ?? 0) + 1 }));
      if (m?.type === 'site-scroll') {
        const el = document.querySelector(`[data-section="${CSS.escape(m.sectionId)}"]`);
        if (!el) return;
        // Already on screen: don't jump while the host is working on it.
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.6 && r.bottom > window.innerHeight * 0.2) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'site-preview-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!state) return <div className="grid min-h-svh place-items-center bg-[#FBF6EC] text-[#1E2250]/60">Loading preview…</div>;
  return (
    <>
      {/* Phones overlay their scrollbar; hide the desktop one so the frame looks like a phone. */}
      <style>{'html{scrollbar-width:none}html::-webkit-scrollbar{display:none}'}</style>
      <SiteRenderer data={state.data} doc={state.doc} preview replayKey={state.replay} editing={editor.on} />
      {editor.on && <CanvasEditor doc={state.doc} selKey={editor.key} selSection={editor.section} typeKey={typeKey} photoMode={editor.photoMode} />}
    </>
  );
}
