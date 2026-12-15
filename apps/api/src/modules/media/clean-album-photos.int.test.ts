/**
 * The one-time album cleanup against a real Postgres and an in-memory bucket. Opt-in: set
 * TEST_DATABASE_URL to a throwaway database with migrations applied. Never point it at production.
 */
import { createDb, eq, mediaAssets, users, type DbHandle } from '@cardai/db';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanAlbumPhotos } from './clean-album-photos.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('cleanAlbumPhotos (real database)', () => {
  let handle: DbHandle;
  let userId = '';
  let files: Map<string, Buffer>;
  let deleteFails = false;
  const plain = sharp({ create: { width: 800, height: 600, channels: 3, background: '#a33' } }).jpeg();
  const storage = {
    get: async (k: string) => {
      const f = files.get(k);
      if (!f) throw new Error('NoSuchKey');
      return f;
    },
    put: async (k: string, b: Buffer | Uint8Array) => {
      files.set(k, Buffer.from(b));
      return { key: k, url: k, bytes: b.byteLength };
    },
    delete: async (k: string) => {
      if (deleteFails) throw new Error('storage down');
      files.delete(k);
    },
  };
  const run = (apply: boolean) => cleanAlbumPhotos(handle.db, storage, { apply, log: () => undefined });
  const add = async (name: string, body: Buffer | null, meta: Record<string, unknown> = {}) => {
    const storageKey = `u/${userId}/album/e/${name}.jpg`;
    if (body) files.set(storageKey, body);
    const [row] = await handle.db
      .insert(mediaAssets)
      .values({ userId, kind: 'photo', storageKey, contentType: 'image/jpeg', ready: true, meta: { source: 'guest_album', uploader: 'Ravi', approved: true, ...meta } })
      .returning();
    return row!;
  };
  const reload = async (id: string) => (await handle.db.select().from(mediaAssets).where(eq(mediaAssets.id, id)))[0]!;
  const withGps = () => plain.clone().withExif({ IFD3: { GPSLatitude: '28/1 36/1 0/1', GPSLatitudeRef: 'N' } }).toBuffer();

  beforeAll(async () => {
    handle = createDb(url!, { max: 2 });
    userId = (await handle.db.insert(users).values({ email: `int-clean-${Date.now().toString(36)}@test.invalid`, name: 'T' }).returning())[0]!.id;
  });
  beforeEach(async () => {
    files = new Map();
    deleteFails = false;
    await handle.db.delete(mediaAssets).where(eq(mediaAssets.userId, userId));
  });
  afterAll(async () => {
    if (!handle) return;
    if (userId) await handle.db.delete(users).where(eq(users.id, userId));
    await handle.close();
  });

  it('changes nothing in a dry run', async () => {
    const row = await add('gps', await withGps());
    expect(await run(false)).toMatchObject({ checked: 1, hidden: 1, cleaned: 0 });
    expect(await reload(row.id)).toEqual(row);
    expect([...files.keys()]).toEqual([row.storageKey]);
  });

  it('moves a cleaned photo to a new address, removes the old file, and has nothing left to do', async () => {
    const row = await add('gps', await withGps());
    expect(await run(true)).toEqual({ checked: 1, hidden: 1, cleaned: 1, invalid: [], failed: [] });
    const now = await reload(row.id);
    expect(now.storageKey).not.toBe(row.storageKey);
    expect(now.storageKey).toMatch(new RegExp(`^u/${userId}/album/e/[0-9a-f-]{36}\\.jpg$`));
    expect(now.meta).toMatchObject({ source: 'guest_album', uploader: 'Ravi', approved: true, thumb: true });
    expect(now.meta).not.toHaveProperty('oldKey');
    expect([...files.keys()].sort()).toEqual([now.storageKey, now.storageKey.replace('.jpg', '.thumb.webp')].sort());
    expect((await sharp(files.get(now.storageKey)!).metadata()).exif).toBeUndefined();
    expect(await run(true)).toMatchObject({ checked: 0, cleaned: 0 });
  });

  it('keeps the address of a photo that was already clean, and only adds the small copy', async () => {
    const body = await plain.clone().toBuffer();
    const row = await add('clean', body);
    expect(await run(true)).toMatchObject({ checked: 1, hidden: 0, cleaned: 0 });
    expect((await reload(row.id)).storageKey).toBe(row.storageKey);
    expect(files.get(row.storageKey)).toEqual(body);
    expect(files.size).toBe(2);
  });

  it('leaves files that are not photos, missing files and the host’s own photos alone', async () => {
    const fake = await add('fake', Buffer.from('<script>'));
    const missing = await add('missing', null);
    const host = await add('host', await withGps(), { source: undefined });
    expect(await run(true)).toEqual({ checked: 2, hidden: 0, cleaned: 0, invalid: [fake.id], failed: [missing.id] });
    expect(files.has(fake.storageKey)).toBe(true);
    expect(await reload(host.id)).toEqual(host);
  });

  it('finishes removing the old file on the next run when storage failed half way', async () => {
    const row = await add('gps', await withGps());
    deleteFails = true;
    expect(await run(true)).toMatchObject({ failed: [row.id] });
    expect(files.has(row.storageKey)).toBe(true);
    expect((await reload(row.id)).meta.oldKey).toBe(row.storageKey);
    deleteFails = false;
    expect((await run(true)).failed).toEqual([]);
    expect(files.has(row.storageKey)).toBe(false);
    expect((await reload(row.id)).meta).not.toHaveProperty('oldKey');
  });
});
