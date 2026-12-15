import { and, asc, eq, gt, mediaAssets, sql, type Database } from '@cardai/db';
import { randomUUID } from 'node:crypto';
import type { S3Storage } from '../../infra/infra.module.js';
import { NotAnImageError, processImage, thumbKeyFor } from './image-process.js';

type Row = typeof mediaAssets.$inferSelect;

export interface AlbumCleanupReport {
  /** Photos stored before guest uploads were cleaned. */
  checked: number;
  /** Of those, photos that carry hidden camera data (possibly a GPS position). */
  hidden: number;
  /** Photos rewritten without it (always 0 in a dry run). */
  cleaned: number;
  /** Not valid photos: never touched, for a person to look at. */
  invalid: string[];
  /** Could not be read or saved; running again retries them. */
  failed: string[];
}

const PAGE = 100;

/**
 * One-time cleanup of guest album photos uploaded before `MediaService.finishUpload` handled them:
 * removes hidden camera data and adds the small copy. A dry run unless `apply` is set.
 *
 * A cleaned photo gets a NEW key and its old file is deleted, because files are served with a
 * one-year immutable cache: overwriting in place would leave the old copy on the CDN. The old key
 * stays in `meta.oldKey` until its file is gone, so an interrupted run never loses track of one.
 * Done photos have a small copy (`meta.thumb`) and are skipped, so it can be run again safely.
 */
export async function cleanAlbumPhotos(db: Database, storage: Pick<S3Storage, 'get' | 'put' | 'delete'>, opts: { apply: boolean; log: (line: string) => void }): Promise<AlbumCleanupReport> {
  const report: AlbumCleanupReport = { checked: 0, hidden: 0, cleaned: 0, invalid: [], failed: [] };
  let after: string | undefined;
  for (;;) {
    const rows = await db
      .select()
      .from(mediaAssets)
      .where(
        and(
          eq(mediaAssets.ready, true),
          sql`${mediaAssets.meta}->>'source' = 'guest_album'`,
          sql`(${mediaAssets.meta}->>'thumb' is distinct from 'true' or ${mediaAssets.meta} ? 'oldKey')`,
          after ? gt(mediaAssets.id, after) : undefined,
        ),
      )
      .orderBy(asc(mediaAssets.id))
      .limit(PAGE);
    // One at a time: the server is small, and nobody is waiting for this.
    for (const row of rows) {
      try {
        if (typeof row.meta.oldKey === 'string') {
          if (opts.apply) await removeOldFile(db, storage, row.id, row.meta.oldKey);
          opts.log(`${opts.apply ? 'finished' : 'unfinished from an earlier run'}  ${row.id}`);
          continue;
        }
        report.checked++;
        await cleanOne(db, storage, row, opts, report);
      } catch (err) {
        if (err instanceof NotAnImageError) report.invalid.push(row.id);
        else report.failed.push(row.id);
        opts.log(`${err instanceof NotAnImageError ? 'not a photo' : 'failed'}  ${row.id}  ${(err as Error).message}`);
      }
    }
    if (rows.length < PAGE) return report;
    after = rows.at(-1)!.id;
  }
}

async function cleanOne(
  db: Database,
  storage: Pick<S3Storage, 'get' | 'put' | 'delete'>,
  row: Row,
  opts: { apply: boolean; log: (line: string) => void },
  report: AlbumCleanupReport,
): Promise<void> {
  const photo = await processImage(await storage.get(row.storageKey), row.contentType);
  if (photo.changed) {
    report.hidden++;
    opts.log(`${opts.apply ? 'cleaning' : 'would clean'}  ${row.id}`);
  }
  if (!opts.apply) return;

  const key = photo.changed ? row.storageKey.replace(/[^/]+(\.[a-z0-9]+)$/i, `${randomUUID()}$1`) : row.storageKey;
  if (photo.changed) await storage.put(key, photo.buffer, row.contentType);
  await storage.put(thumbKeyFor(key), photo.thumb, 'image/webp');

  // Merged in SQL, not written back whole: the family may approve the photo while this runs.
  const added = { thumb: true, focus: photo.focus, ...(photo.changed ? { oldKey: row.storageKey } : {}) };
  const [saved] = await db
    .update(mediaAssets)
    .set({ storageKey: key, bytes: photo.buffer.byteLength, width: photo.width, height: photo.height, meta: sql`${mediaAssets.meta} || ${JSON.stringify(added)}::jsonb` })
    .where(and(eq(mediaAssets.id, row.id), eq(mediaAssets.storageKey, row.storageKey)))
    .returning({ id: mediaAssets.id });
  if (!saved) {
    // Deleted by the family meanwhile: don't leave the new files behind.
    if (photo.changed) await storage.delete(key);
    await storage.delete(thumbKeyFor(key));
    return;
  }
  if (!photo.changed) return;
  await removeOldFile(db, storage, row.id, row.storageKey);
  report.cleaned++;
}

async function removeOldFile(db: Database, storage: Pick<S3Storage, 'delete'>, id: string, oldKey: string): Promise<void> {
  await storage.delete(oldKey);
  await db.update(mediaAssets).set({ meta: sql`${mediaAssets.meta} - 'oldKey'` }).where(eq(mediaAssets.id, id));
}
