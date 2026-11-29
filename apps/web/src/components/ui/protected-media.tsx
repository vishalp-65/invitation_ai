'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * Shows a low-quality preview (image or video) while making it hard to keep: no right-click /
 * long-press "Save image", no drag-out, no native video download or picture-in-picture, hidden
 * when printing, and blurred while the page is in the background (phone app switcher snapshots,
 * desktop snipping tools that take focus) or a screenshot shortcut is pressed.
 *
 * A web page cannot truly block screenshots on any OS; the watermark baked into the file is the
 * real protection. This only removes the easy ways to walk off with a clean copy.
 */
export function ProtectedMedia({ src, kind, className, alt = '' }: { src: string; kind: 'image' | 'video'; className?: string; alt?: string }) {
  const [hidden, setHidden] = useState(false);
  const [muted, setMuted] = useState(true);
  const timer = useRef<number | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const hideFor = (ms: number) => {
      setHidden(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setHidden(document.visibilityState === 'hidden' || !document.hasFocus()), ms);
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? setHidden(true) : hideFor(300));
    const onBlur = () => setHidden(true);
    const onFocus = () => hideFor(300);
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      // PrintScreen (Windows/Linux), Win+Shift+S, Cmd+Shift+3/4/5 (macOS).
      const shot = k === 'printscreen' || (e.shiftKey && (e.metaKey || e.ctrlKey) && ['s', '3', '4', '5'].includes(k));
      if (!shot) return;
      hideFor(1500);
      // PrintScreen copies to the clipboard on Windows: overwrite it once the key is let go.
      if (k === 'printscreen' && e.type === 'keyup') void navigator.clipboard?.writeText('').catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
    };
  }, []);

  // Pause while hidden too, so a screen recording of the background tab gets nothing useful.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (hidden) v.pause();
    else void v.play().catch(() => undefined);
  }, [hidden]);

  const guard: CSSProperties = { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' };
  const block = (e: { preventDefault: () => void }) => e.preventDefault();

  return (
    <div
      className={`relative overflow-hidden select-none print:hidden ${className ?? ''}`}
      style={guard}
      onContextMenu={block}
      onDragStart={block}
      onCopy={block}
    >
      {kind === 'image' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          draggable={false}
          className={`pointer-events-none block h-full w-full object-contain transition-[filter] duration-150 ${hidden ? 'blur-2xl' : ''}`}
          style={guard}
        />
      ) : (
        <video
          ref={video}
          src={src}
          autoPlay
          loop
          muted={muted}
          playsInline
          preload="metadata"
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload noplaybackrate noremoteplayback"
          className={`pointer-events-none block h-full w-full object-contain transition-[filter] duration-150 ${hidden ? 'blur-2xl' : ''}`}
          style={guard}
        />
      )}
      {/* The layer people actually touch: long-press / right-click land here, not on the file. */}
      <div
        className="absolute inset-0"
        style={guard}
        aria-hidden
        onClick={kind === 'video' ? () => setMuted((m) => !m) : undefined}
      />
    </div>
  );
}
