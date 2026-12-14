'use client';

import type { DesignDoc } from '@cardai/shared';

/**
 * Editor drafts kept on this device (IndexedDB), so every edit is safe the moment it is made:
 * offline, on a flaky network, or if the tab is closed before the server has it. One record per
 * invitation, holding the document and the server version it was edited from.
 */
export interface LocalDraft {
  eventId: string;
  doc: DesignDoc;
  /** designVersion the edits started from (0 = never saved). */
  base: number;
  savedAt: number;
}

const DB_NAME = 'noyta-editor';
const STORE = 'drafts';
/** Drafts older than this are dropped on open (the server copy is the truth by then). */
const MAX_AGE_MS = 30 * 24 * 3600_000;

let dbp: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbp ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'eventId' });
      req.onsuccess = () => resolve(req.result);
      // Private mode / storage blocked: the editor still works, just without local drafts.
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const tx = db.transaction(STORE, mode);
          const req = fn(tx.objectStore(STORE));
          tx.oncomplete = () => resolve(req ? req.result : undefined);
          tx.onerror = () => resolve(undefined);
          tx.onabort = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      }),
  );
}

export async function readDraft(eventId: string): Promise<LocalDraft | null> {
  const d = await run<LocalDraft>('readonly', (s) => s.get(eventId));
  if (!d) return null;
  if (Date.now() - d.savedAt > MAX_AGE_MS) {
    void clearDraft(eventId);
    return null;
  }
  return d;
}

export function writeDraft(d: LocalDraft): Promise<unknown> {
  return run('readwrite', (s) => s.put(d));
}

export function clearDraft(eventId: string): Promise<unknown> {
  return run('readwrite', (s) => s.delete(eventId));
}

/** Sign-out: nothing of this account's designs stays on a shared device. */
export function clearAllDrafts(): Promise<unknown> {
  return run('readwrite', (s) => s.clear());
}

/** Drops expired drafts of every invitation (once per page load, when the editor opens). */
let swept = false;
export function sweepDrafts(): void {
  if (swept) return;
  swept = true;
  const cutoff = Date.now() - MAX_AGE_MS;
  void run('readwrite', (s) => {
    const req = s.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return;
      if ((c.value as LocalDraft).savedAt < cutoff) c.delete();
      c.continue();
    };
  });
}
