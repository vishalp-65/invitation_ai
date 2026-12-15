/* eslint-disable no-console -- a command-line tool: its output is the report */
/**
 * One-time: removes hidden camera data (GPS position) from guest album photos uploaded before the
 * API did it on upload. Reports only; nothing changes without `--apply`.
 *
 *   node apps/api/dist/scripts/clean-album-photos.js            # what it would do
 *   node apps/api/dist/scripts/clean-album-photos.js --apply    # do it (cannot be undone)
 *
 * Steps on the server, and the CDN purge that must follow: docs/DEPLOYMENT.md.
 */
import { createDb } from '@cardai/db';
import { storageFromEnv } from '@cardai/infra';
import { loadEnv } from '../config/env.js';
import { cleanAlbumPhotos } from '../modules/media/clean-album-photos.js';

const unknown = process.argv.slice(2).filter((a) => a !== '--apply');
if (unknown.length) {
  console.error(`Unknown option: ${unknown.join(' ')}. The only option is --apply.`);
  process.exit(2);
}
const apply = process.argv.includes('--apply');
const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL, { max: 2 });
try {
  console.log(`${apply ? 'APPLYING changes' : 'DRY RUN, nothing is changed'}: bucket ${env.S3_BUCKET}, database ${new URL(env.DATABASE_URL).host}`);
  const r = await cleanAlbumPhotos(db, storageFromEnv(env), { apply, log: (line) => console.log(line) });
  console.log(`\nChecked ${r.checked} photos. ${r.hidden} with hidden camera data, ${r.cleaned} cleaned, ${r.invalid.length} not valid photos, ${r.failed.length} failed.`);
  if (apply && r.cleaned) console.log('Now purge the CDN cache, or old copies stay available by their old address.');
  if (!apply && r.hidden) console.log('Run again with --apply to clean them.');
  if (r.failed.length) process.exitCode = 1;
} finally {
  await close();
}
