'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * True while a preview should be hidden: the page is in the background (phone app-switcher
 * snapshots, desktop snipping tools that take focus) or a screenshot shortcut was just pressed.
 *
 * A web page cannot truly block screenshots on any OS; the watermark is the real protection.
 * This only removes the easy ways to walk off with a clean copy. `enabled: false` never hides.
 */
export function useScreenshotGuard(enabled = true): boolean {
  const [hidden, setHidden] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setHidden(false);
      return;
    }
    const hideFor = (ms: number) => {
      setHidden(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setHidden(document.visibilityState === 'hidden' || !document.hasFocus()), ms);
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? setHidden(true) : hideFor(300));
    const onBlur = () => setHidden(true);
    const onFocus = () => hideFor(300);
    const onKey = (e: KeyboardEvent) => {
      const k = e.key?.toLowerCase() ?? '';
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
  }, [enabled]);

  return hidden;
}
