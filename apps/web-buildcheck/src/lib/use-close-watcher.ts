'use client';

import { useEffect, useRef } from 'react';

type Watcher = { onclose: (() => void) | null; destroy: () => void };
type WatcherCtor = new () => Watcher;

/**
 * Android's Back gesture closes this overlay instead of leaving the page, like it already does for
 * a native modal <dialog>. Uses the browser's CloseWatcher (Chrome 126+); where it's missing,
 * nothing changes. Touch screens only: on a desktop it would also fire on Escape, which these
 * overlays already handle themselves. `onClose` must be safe to call when already closed.
 */
export function useCloseWatcher(open: boolean, onClose: () => void) {
  const cb = useRef(onClose);
  useEffect(() => {
    cb.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const Ctor = (window as unknown as { CloseWatcher?: WatcherCtor }).CloseWatcher;
    if (!Ctor || !window.matchMedia('(pointer: coarse)').matches) return;
    let watcher: Watcher;
    try {
      watcher = new Ctor();
    } catch {
      return;
    }
    watcher.onclose = () => cb.current();
    return () => watcher.destroy();
  }, [open]);
}
