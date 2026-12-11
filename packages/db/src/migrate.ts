import { createDb } from './client.js';
import { runMigrations } from './migrations.js';

const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');

const handle = createDb(url, { max: 1 });

await runMigrations(handle.db);
console.warn('✔ migrations applied');
await handle.close();
