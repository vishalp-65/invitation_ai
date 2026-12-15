'use client';

import type { SaveSiteConflict, SaveSiteInput, SaveSiteResult, SiteDoc, SiteSettingsDto } from '@cardai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/hooks';

export type SiteSaveState = 'saved' | 'saving' | 'dirty' | 'error' | 'conflict';

/** Quiet time after the last edit before the page is saved. */
const DEBOUNCE_MS = 800;
const RETRY_MS = [3000, 8000, 20000, 30000];

/** Offline, busy or restarting: worth trying again without the host doing anything. */
const isTemporary = (e: unknown) => !(e instanceof ApiError) || e.status === 429 || e.status >= 500;

/**
 * Saves the website builder's document: shortly after the last edit, and at once when the host
 * leaves or the tab is hidden. One request at a time, so an older copy can never land after a
 * newer one, and "saved" is only said when the newest edit is what the server has.
 *
 * Saves name the copy they started from (`rev`). If someone else saved the page meanwhile, nothing
 * is overwritten: `conflict` is set and the host picks a copy.
 */
export function useSiteAutosave(eventId: string) {
  const qc = useQueryClient();
  const [state, setState] = useState<SiteSaveState>('saved');
  /** Newest edit, and the last one the server has. The same object = nothing to save. */
  const latest = useRef<SiteDoc | null>(null);
  const saved = useRef<SiteDoc | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failures = useRef(0);
  /** The server copy these edits sit on; unset until the page is loaded. */
  const rev = useRef<string | undefined>(undefined);
  const [conflict, setConflict] = useState<SaveSiteConflict | null>(null);
  const blocked = useRef(false);
  const mounted = useRef(true);

  const isDirty = useCallback(() => latest.current !== saved.current, []);

  const put = useCallback(async () => {
    const doc = latest.current!;
    setState('saving');
    const json: SaveSiteInput = { site: doc, base: rev.current };
    const res = await api<SaveSiteResult>(`/events/${eventId}/site`, { method: 'PUT', json }).catch((err: unknown) => {
      const other = err instanceof ApiError && err.status === 409 ? (err.details as SaveSiteConflict | undefined) : undefined;
      if (other?.site) {
        blocked.current = true;
        setConflict(other);
        setState('conflict');
      }
      throw err;
    });
    rev.current = res.rev;
    saved.current = doc;
    failures.current = 0;
    // Other pages (and this builder, reopened) read the page from this cache.
    qc.setQueryData<SiteSettingsDto>(qk.site(eventId), (cur) => (cur ? { ...cur, site: doc, rev: res.rev, isDefault: false } : cur));
    setState(latest.current === doc ? 'saved' : 'dirty');
  }, [eventId, qc]);

  /** Saves everything now. Resolves once the server has the newest edit; throws if it can't. */
  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    while (latest.current !== saved.current) {
      if (blocked.current) throw new Error('Choose which copy of the website to keep first.');
      running.current ??= put().finally(() => (running.current = null));
      await running.current;
    }
  }, [put]);

  /** Background save: tells the host once per outage, and keeps trying while that can help. */
  const autosave = useCallback(() => {
    flush().catch((err: unknown) => {
      // The dialog asks; once the builder is closed, a message is all that is left to show.
      if (blocked.current && mounted.current) return;
      setState('error');
      if (failures.current === 0 || !isTemporary(err)) toast.error(err instanceof ApiError ? err.message : 'Could not save. Check your connection.');
      const wait = RETRY_MS[Math.min(failures.current++, RETRY_MS.length - 1)]!;
      if (isTemporary(err)) timer.current ??= setTimeout(autosave, wait);
    });
  }, [flush]);

  /** Call with every new version of the page. */
  const changed = useCallback(
    (doc: SiteDoc) => {
      latest.current = doc;
      if (blocked.current) return;
      setState('dirty');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(autosave, DEBOUNCE_MS);
    },
    [autosave],
  );

  /** The page as loaded: edits from here on are based on this copy. */
  const start = useCallback((loadedRev: string | undefined) => void (rev.current = loadedRev), []);

  /** Settles a conflict. 'mine' saves this copy over the other; 'theirs' returns the other one to show. */
  const resolve = useCallback(
    (choice: 'mine' | 'theirs'): SiteDoc | null => {
      if (!conflict) return null;
      blocked.current = false;
      rev.current = conflict.rev;
      setConflict(null);
      if (choice === 'mine') {
        autosave();
        return null;
      }
      latest.current = saved.current = conflict.site;
      setState('saved');
      return conflict.site;
    },
    [conflict, autosave],
  );

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  useEffect(() => {
    const saveNow = () => isDirty() && autosave();
    const onHide = () => document.visibilityState === 'hidden' && saveNow();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty()) e.preventDefault();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', saveNow);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', saveNow);
      window.removeEventListener('beforeunload', onBeforeUnload);
      // Leaving for another page of the app: the last edit still goes out.
      saveNow();
    };
  }, [autosave, isDirty]);

  return { state, start, changed, flush, conflict, resolve };
}
