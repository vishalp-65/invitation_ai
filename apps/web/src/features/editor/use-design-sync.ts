'use client';

import { diffDesign, type DesignDoc, type EventDto, type SyncDesignConflict, type SyncDesignInput, type SyncDesignResult } from '@cardai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { clearDraft, readDraft, sweepDrafts, writeDraft } from './local-drafts';
import { useEditor } from './store';

/**
 * - `saved`: the server has every edit;
 * - `pending` / `saving`: edits are on this device and on their way;
 * - `offline`: edits are safe on this device, the server will get them when the network is back;
 * - `conflict`: the design was saved from another device meanwhile; the host picks a copy;
 * - `error`: the server refused the changes (rare; retry sends the whole design).
 */
export type SyncState = 'saved' | 'pending' | 'saving' | 'offline' | 'conflict' | 'error';

/** Quiet time after the last edit before a batch goes out, and the longest an edit waits. */
const DEBOUNCE_MS = 2000;
const MAX_WAIT_MS = 8000;
/** Device drafts are written at most this often while dragging or typing. */
const LOCAL_MS = 400;
const RETRY_MS = [2000, 5000, 15000, 30000];
/** More ops than this and the whole document is smaller to send. */
const MAX_OPS = 300;
const KEEPALIVE_MAX = 60_000;

/** No connection, or a server asking for a pause: the same request works later. */
const isNetworkError = (e: unknown) => !(e instanceof ApiError) || [0, 429, 502, 503, 504].includes(e.status);

/**
 * Local-first design sync. Every edit is written to this device at once (IndexedDB); the server
 * gets only what changed (ops from diffDesign), batched every few seconds and when the tab is
 * hidden, in one PATCH that the API applies with a single conditional UPDATE. Dragging a layer
 * for ten seconds is one small request, not one per frame.
 *
 * It listens to the store outside React, so edits don't re-render the editor shell.
 */
export function useDesignSync(event: EventDto | undefined) {
  const qc = useQueryClient();
  const eventId = event?.id;
  const [state, setState] = useState<SyncState>('saved');
  const [conflict, setConflict] = useState<SyncDesignConflict | null>(null);

  /**
   * This invitation's newest document. The store is shared by every editor: once this one closes it
   * is emptied, then filled with the next invitation, while a save here may still be on its way.
   */
  const latest = useRef<DesignDoc | null>(null);
  // What the server has (null = never saved: the first sync sends the whole document).
  const serverDoc = useRef<DesignDoc | null>(null);
  const version = useRef(0);
  const opened = useRef<string | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstPending = useRef<number | null>(null);
  const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retry = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef<SyncState>('saved');
  const set = useCallback((s: SyncState) => {
    stateRef.current = s;
    setState(s);
  }, []);

  const saveLocal = useCallback(() => {
    if (localTimer.current) clearTimeout(localTimer.current);
    localTimer.current = null;
    const doc = latest.current;
    if (eventId && doc && doc !== serverDoc.current) void writeDraft({ eventId, doc, base: version.current, savedAt: Date.now() });
  }, [eventId]);

  const accept = useCallback(
    (doc: DesignDoc | null, v: number) => {
      serverDoc.current = doc;
      version.current = v;
      if (eventId) qc.setQueryData<EventDto>(qk.event(eventId), (cur) => (cur ? { ...cur, design: doc, designVersion: v } : cur));
    },
    [eventId, qc],
  );

  const send = useCallback(
    async (keepalive = false, body?: SyncDesignInput): Promise<void> => {
      if (!eventId) return;
      const doc = latest.current;
      if (!doc) return;
      if (!body) {
        if (doc === serverDoc.current) return void set('saved');
        const ops = serverDoc.current ? diffDesign(serverDoc.current, doc) : null;
        if (ops && ops.length === 0) {
          serverDoc.current = doc;
          void clearDraft(eventId);
          return void set('saved');
        }
        body = ops && ops.length <= MAX_OPS ? { base: version.current, ops } : { base: version.current, design: doc };
      }
      set('saving');
      // Browsers refuse keepalive bodies over 64 KB; a big batch goes as a normal request (the
      // device draft still has it if the page is gone first).
      const small = keepalive && JSON.stringify(body).length < KEEPALIVE_MAX;
      try {
        const res = await api<SyncDesignResult>(`/events/${eventId}/design`, { method: 'PATCH', json: body, keepalive: small });
        accept(doc, res.version);
        retry.current = 0;
        if (latest.current === doc) {
          void clearDraft(eventId);
          set('saved');
        } else {
          // Newer edits are waiting: re-save the device draft against the new version, or a
          // reopen after a crash would take this device's own save for another device's.
          saveLocal();
          set('pending');
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          const details = e.details as SyncDesignConflict | undefined;
          setConflict(details ?? { conflict: true, version: version.current, design: null });
          set('conflict');
          return;
        }
        if (isNetworkError(e)) {
          set('offline');
          const wait = RETRY_MS[Math.min(retry.current++, RETRY_MS.length - 1)]!;
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => void flush().catch(() => undefined), wait);
          return;
        }
        // The server refused the ops (e.g. it lost track of a page): the whole document fixes it.
        if (body.ops) return send(keepalive, { base: version.current, design: doc });
        set('error');
        throw e;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flush is stable for an event
    [eventId, accept, set, saveLocal],
  );

  /** Send everything now (Done, download, share, Ctrl+S). Resolves once the server has it. */
  const flush = useCallback(
    async (keepalive = false): Promise<void> => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      firstPending.current = null;
      if (stateRef.current === 'conflict') throw new Error('Choose which copy of the design to keep first.');
      // One request at a time, so an older batch can never land after a newer one.
      while (inflight.current) await inflight.current.catch(() => undefined);
      const run = send(keepalive).finally(() => {
        if (inflight.current === run) inflight.current = null;
      });
      inflight.current = run;
      await run;
      if (stateRef.current === 'offline') throw new ApiError(503, 'You are offline. Your changes are saved on this device.');
    },
    [send],
  );

  /** Opens a design: the server copy, unless this device has newer unsynced edits of it. */
  const open = useCallback(
    async (server: DesignDoc, ev: EventDto) => {
      if (opened.current === ev.id) return;
      opened.current = ev.id;
      serverDoc.current = ev.design;
      version.current = ev.designVersion ?? 0;
      sweepDrafts();
      const draft = await readDraft(ev.id);
      if (!draft || JSON.stringify(draft.doc) === JSON.stringify(ev.design)) {
        useEditor.getState().load(server);
        if (draft) void clearDraft(ev.id);
        return;
      }
      // Edits made on this device that never reached the server (offline, closed tab).
      useEditor.getState().load(draft.doc);
      if (draft.base === version.current) {
        set('pending');
        timer.current = setTimeout(() => void flush().catch(() => undefined), 300);
      } else {
        // Someone saved from another device since: let the host choose.
        setConflict({ conflict: true, version: version.current, design: ev.design });
        set('conflict');
      }
    },
    [flush, set],
  );

  /** Settles a conflict: keep this device's copy (overwrites the other) or take the saved one. */
  const resolve = useCallback(
    async (choice: 'mine' | 'theirs') => {
      const c = conflict;
      if (!c || !eventId) return;
      setConflict(null);
      if (choice === 'theirs' && c.design) {
        accept(c.design, c.version);
        useEditor.getState().load(c.design);
        void clearDraft(eventId);
        set('saved');
        return;
      }
      version.current = c.version;
      // The server now has the other copy, which this device never saw: until ours lands, only
      // the whole document is a safe thing to send (a diff against our old base would be wrong).
      serverDoc.current = null;
      stateRef.current = 'pending';
      const doc = latest.current;
      if (!doc) return;
      // In the same queue as every other save, so edits made meanwhile wait for this one.
      const run = send(false, { base: c.version, design: doc, force: true }).finally(() => {
        if (inflight.current === run) inflight.current = null;
      });
      inflight.current = run;
      await run;
    },
    [conflict, eventId, accept, send, set],
  );

  // Every edit: save on the device soon, and schedule a server batch.
  useEffect(
    () =>
      useEditor.subscribe((s, prev) => {
        if (s.doc === prev.doc || !s.doc) return;
        latest.current = s.doc;
        if (s.version === 0 || !eventId) return;
        if (!localTimer.current) localTimer.current = setTimeout(saveLocal, LOCAL_MS);
        if (stateRef.current === 'conflict') return;
        if (stateRef.current !== 'saving' && stateRef.current !== 'offline') set('pending');
        const now = Date.now();
        firstPending.current ??= now;
        if (timer.current) clearTimeout(timer.current);
        const wait = Math.max(0, Math.min(DEBOUNCE_MS, firstPending.current + MAX_WAIT_MS - now));
        timer.current = setTimeout(() => void flush().catch(() => undefined), wait);
      }),
    [eventId, flush, saveLocal, set],
  );

  // Hidden tab (phone lock, app switch) or back online: send now. Leaving the editor: send too.
  useEffect(() => {
    // A queued batch counts too: edits made while a save was in flight leave the state at 'saving'.
    const pending = () => stateRef.current === 'pending' || stateRef.current === 'offline' || timer.current !== null;
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return;
      saveLocal();
      if (pending()) void flush(true).catch(() => undefined);
    };
    const onOnline = () => pending() && void flush().catch(() => undefined);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', onOnline);
    window.addEventListener('pagehide', saveLocal);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pagehide', saveLocal);
      saveLocal();
      if (pending()) void flush(true).catch(() => undefined);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [flush, saveLocal]);

  // Closing the tab with edits only on this device: they survive (IndexedDB), but warn anyway
  // while the server doesn't have them, since the host may open the card elsewhere next.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (stateRef.current === 'pending' || stateRef.current === 'saving' || stateRef.current === 'error') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  return { state, flush, open, conflict, resolve };
}
