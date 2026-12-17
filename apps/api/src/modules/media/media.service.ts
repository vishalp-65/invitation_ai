import { and, desc, eq, inArray, mediaAssets, musicTracks, or, sql, type Database } from '@cardai/db';
import type { MediaAssetDto, PresignUploadInput } from '@cardai/shared';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from '../../common/auth.decorators.js';
import { TtlCache } from '../../common/ttl-cache.js';
import { ENV, type Env } from '../../config/env.js';
import { CacheBus } from '../../infra/cache-bus.js';
import { DB, STORAGE, type S3Storage } from '../../infra/infra.module.js';
import { EventsService } from '../events/events.service.js';
import { looksLikeAudio } from './audio-check.js';
import { NotAnImageError, processImage, thumbKeyFor } from './image-process.js';
import { presignUpload } from './upload-signer.js';

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'video/mp4': 'mp4',
};

export type AssetRow = typeof mediaAssets.$inferSelect;
type MusicTrackRow = typeof musicTracks.$inferSelect;

const LIBRARY_TTL_MS = 60_000;

const isFocus = (v: unknown): v is { x: number; y: number } => typeof v === 'object' && v !== null && typeof (v as { x?: unknown }).x === 'number' && typeof (v as { y?: unknown }).y === 'number';

/** Total file storage per account (uploads + AI output), so one account can't fill the bucket. */
export const USER_STORAGE_QUOTA_BYTES = 2 * 1024 ** 3;

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  /** Every track (active or not): each website view needs it, and only an admin changes it. */
  private readonly tracks = new TtlCache<MusicTrackRow[]>(LIBRARY_TTL_MS, async () => this.db.select().from(musicTracks));

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: S3Storage,
    @Inject(ENV) private readonly env: Env,
    private readonly events: EventsService,
    private readonly bus: CacheBus,
  ) {
    bus.on('music', () => this.tracks.clear());
  }

  /** Call after an admin adds, edits or removes a track: drops the list on every API instance. */
  forgetMusicLibrary() {
    this.bus.publish('music');
  }

  /** Step 1: reserve an asset row and hand the browser a presigned PUT URL. */
  async presign(user: AuthUser, input: PresignUploadInput) {
    if (input.eventId) await this.events.assertAccess(user, input.eventId);
    const [usage] = await this.db
      .select({ bytes: sql<number>`coalesce(sum(${mediaAssets.bytes}), 0)::bigint` })
      .from(mediaAssets)
      .where(eq(mediaAssets.userId, user.id));
    if (Number(usage?.bytes ?? 0) + input.bytes > USER_STORAGE_QUOTA_BYTES) {
      throw new BadRequestException('Your storage is full (2 GB). Delete some photos or music you no longer need, then try again.');
    }
    const id = randomUUID();
    const key = `u/${user.id}/${id}.${EXT[input.contentType] ?? 'bin'}`;
    await this.db.insert(mediaAssets).values({
      id,
      userId: user.id,
      eventId: input.eventId,
      kind: input.contentType.startsWith('audio/') ? 'music' : 'photo',
      storageKey: key,
      contentType: input.contentType,
      bytes: input.bytes,
    });
    return { assetId: id, ...(await presignUpload(this.storage, this.env, key, input.contentType, input.bytes)), url: this.storage.publicUrl(key) };
  }

  /**
   * Step 2: the browser says the upload finished. We check the object is really there and really
   * the picture it claims to be, clean it (location data, camera rotation), and make the small
   * copy and the focal point that lists and crops use.
   */
  async complete(user: AuthUser, assetId: string): Promise<MediaAssetDto> {
    return this.toDto(await this.finishUpload(await this.getOwnedAsset(user, assetId)));
  }

  /** Step 2 for a row the caller has already checked access to (also guests' album photos). */
  async finishUpload(asset: AssetRow): Promise<AssetRow> {
    const head = await this.storage.head(asset.storageKey);
    if (!head) throw new BadRequestException('Upload not found, please try again');
    if (asset.bytes && head.bytes > asset.bytes) throw new BadRequestException('Uploaded file is larger than declared');
    let patch: Partial<AssetRow> = { ready: true, bytes: head.bytes };
    if (asset.contentType.startsWith('image/')) patch = { ...patch, ...(await this.inspectImage(asset)) };
    if (asset.contentType.startsWith('audio/')) await this.inspectAudio(asset);
    const [row] = await this.db.update(mediaAssets).set(patch).where(eq(mediaAssets.id, asset.id)).returning();
    return row!;
  }

  /** Validates and cleans a stored photo. A fake image is deleted and refused; other trouble just skips the extras. */
  private async inspectImage(asset: AssetRow): Promise<Partial<AssetRow>> {
    try {
      const original = await this.storage.get(asset.storageKey);
      const r = await processImage(original, asset.contentType);
      if (r.changed) await this.storage.put(asset.storageKey, r.buffer, asset.contentType);
      await this.storage.put(thumbKeyFor(asset.storageKey), r.thumb, 'image/webp');
      return { bytes: r.buffer.byteLength, width: r.width, height: r.height, meta: { ...asset.meta, thumb: true, focus: r.focus } };
    } catch (err) {
      if (err instanceof NotAnImageError) {
        await this.db.delete(mediaAssets).where(eq(mediaAssets.id, asset.id));
        await this.storage.delete(asset.storageKey).catch(() => undefined);
        throw new BadRequestException(err.message);
      }
      this.logger.warn(`Could not process ${asset.id}: ${(err as Error).message}`);
      return {};
    }
  }

  /** A song must really be audio (checked from its first bytes): anything else is deleted and refused. */
  private async inspectAudio(asset: AssetRow): Promise<void> {
    let start: Buffer;
    try {
      start = await this.storage.getStart(asset.storageKey, 12);
    } catch (err) {
      this.logger.warn(`Could not check audio ${asset.id}: ${(err as Error).message}`);
      return;
    }
    if (looksLikeAudio(start)) return;
    await this.db.delete(mediaAssets).where(eq(mediaAssets.id, asset.id));
    await this.storage.delete(asset.storageKey).catch(() => undefined);
    throw new BadRequestException('That file is not a song we can play. Use an MP3, M4A, AAC or OGG file.');
  }

  /** Stores server-generated bytes (AI images, clips). */
  async storeGenerated(params: {
    userId: string;
    eventId: string | null;
    kind: 'ai_image' | 'ai_clip';
    buffer: Buffer;
    contentType: string;
    meta?: Record<string, unknown>;
  }): Promise<AssetRow> {
    const id = randomUUID();
    const key = `u/${params.userId}/${id}.${EXT[params.contentType] ?? 'bin'}`;
    await this.storage.put(key, params.buffer, params.contentType);
    const [row] = await this.db
      .insert(mediaAssets)
      .values({
        id,
        userId: params.userId,
        eventId: params.eventId,
        kind: params.kind,
        storageKey: key,
        contentType: params.contentType,
        bytes: params.buffer.byteLength,
        ready: true,
        meta: params.meta ?? {},
      })
      .returning();
    return row!;
  }

  async listForEvent(user: AuthUser, eventId: string): Promise<{ items: MediaAssetDto[] }> {
    await this.events.assertAccess(user, eventId, 'view');
    const rows = await this.db
      .select()
      .from(mediaAssets)
      // Guest album uploads are moderated in the website builder, not offered as design assets.
      .where(and(eq(mediaAssets.eventId, eventId), eq(mediaAssets.ready, true), sql`coalesce(${mediaAssets.meta}->>'source', '') <> 'guest_album'`))
      .orderBy(desc(mediaAssets.createdAt));
    return { items: rows.map((r) => this.toDto(r)) };
  }

  async remove(user: AuthUser, assetId: string): Promise<void> {
    await this.discard(await this.getOwnedAsset(user, assetId));
  }

  /** Deletes a file the caller has already checked access to (row first; a leftover object is harmless). */
  async discard(asset: AssetRow): Promise<void> {
    await this.db.delete(mediaAssets).where(eq(mediaAssets.id, asset.id));
    await this.storage.delete(asset.storageKey).catch(() => undefined);
    if (asset.meta.thumb) await this.storage.delete(thumbKeyFor(asset.storageKey)).catch(() => undefined);
  }

  /**
   * The owner's asset. Admins may only look (`need: 'view'`), never change or reuse a customer's
   * file: a plain admin JWT carries no DB re-check or scope, so it must not be a write key.
   */
  async getOwnedAsset(user: AuthUser, assetId: string, need: 'view' | 'edit' = 'edit'): Promise<AssetRow> {
    const [asset] = await this.db.select().from(mediaAssets).where(eq(mediaAssets.id, assetId));
    const allowed = asset && (asset.userId === user.id || (need === 'view' && user.role === 'admin' && !user.imp));
    if (!allowed) throw new NotFoundException('File not found');
    return asset;
  }

  /** Resolves asset ids to public URLs, preserving order and skipping missing ones. */
  async urlsFor(ids: string[]): Promise<Map<string, string>> {
    return (await this.urlsWithThumbs(ids)).urls;
  }

  /**
   * Like `urlsFor`, plus full URL → small copy for the photos that have one (grids, lists).
   * `owner`: only assets of that event or its owner's library resolve, so a page can't show
   * another account's photo by putting its id in a saved document; other ids are left out.
   */
  async urlsWithThumbs(ids: string[], owner?: { eventId: string; userId: string }): Promise<{ urls: Map<string, string>; thumbs: Record<string, string> }> {
    if (!ids.length) return { urls: new Map(), thumbs: {} };
    const rows = await this.db
      .select({ id: mediaAssets.id, key: mediaAssets.storageKey, meta: mediaAssets.meta })
      .from(mediaAssets)
      .where(
        and(
          inArray(mediaAssets.id, [...new Set(ids)]),
          eq(mediaAssets.ready, true),
          owner ? or(eq(mediaAssets.eventId, owner.eventId), eq(mediaAssets.userId, owner.userId)) : undefined,
        ),
      );
    const urls = new Map<string, string>();
    const thumbs: Record<string, string> = {};
    for (const r of rows) {
      const url = this.storage.publicUrl(r.key);
      urls.set(r.id, url);
      if ((r.meta as { thumb?: boolean } | null)?.thumb) thumbs[url] = this.storage.publicUrl(thumbKeyFor(r.key));
    }
    return { urls, thumbs };
  }

  async musicLibrary() {
    const rows = (await this.tracks.get()).filter((t) => t.active);
    return { items: rows.map((t) => ({ id: t.id, title: t.title, mood: t.mood, durationSec: t.durationSec, url: this.storage.publicUrl(t.storageKey) })) };
  }

  /** id → URL for the active tracks; `only` limits it to the ids a page can actually play. */
  async musicUrls(only?: Iterable<string | null | undefined>): Promise<Record<string, string>> {
    const want = only ? new Set([...only].filter((x): x is string => Boolean(x))) : null;
    const out: Record<string, string> = {};
    for (const t of await this.tracks.get()) if (t.active && (!want || want.has(t.id))) out[t.id] = this.storage.publicUrl(t.storageKey);
    return out;
  }

  /** The card's track (Edit tab). Hidden tracks keep playing for events that already chose them. */
  async musicUrl(trackId: string | undefined): Promise<string | null> {
    if (!trackId) return null;
    const t = (await this.tracks.get()).find((x) => x.id === trackId);
    return t ? this.storage.publicUrl(t.storageKey) : null;
  }

  toDto(r: AssetRow): MediaAssetDto {
    return {
      id: r.id,
      kind: r.kind,
      url: this.storage.publicUrl(r.storageKey),
      contentType: r.contentType,
      thumbUrl: r.meta.thumb ? this.storage.publicUrl(thumbKeyFor(r.storageKey)) : undefined,
      focus: isFocus(r.meta.focus) ? r.meta.focus : undefined,
      width: r.width,
      height: r.height,
      createdAt: r.createdAt.toISOString(),
    };
  }
}

