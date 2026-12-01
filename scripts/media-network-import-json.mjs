#!/usr/bin/env node
/**
 * One-off copy of an existing JSON-file store (db.json + uploads/) into PostgreSQL.
 *   MEDIA_NETWORK_DATABASE_URL=… node scripts/media-network-import-json.mjs <data-dir>
 * Run scripts/media-network-migrate.mjs first. Refuses to run if the database already holds Media Network data.
 * Stop the application while importing so no writes are lost, then switch it to the database by setting
 * MEDIA_NETWORK_DATABASE_URL. Keep the old directory until you have verified the audit chain in the admin console.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPostgresAdapterFromEnv } from '../lib/media-network/store-postgres.ts';

const dir = process.argv[2];
if (!dir || !process.env.MEDIA_NETWORK_DATABASE_URL) { console.error('Usage: MEDIA_NETWORK_DATABASE_URL=… node scripts/media-network-import-json.mjs <data-dir>'); process.exit(1); }
const data = JSON.parse(readFileSync(join(dir, 'db.json'), 'utf8'));
const adapter = createPostgresAdapterFromEnv();

const counts = {};
await adapter.run((tx) => {
  for (const name of Object.keys(data)) if (tx.list(name).length > 0) throw new Error(`Target already has ${name} records; refusing to import.`);
  for (const [name, records] of Object.entries(data)) {
    for (const record of Object.values(records)) tx.put(name, record);
    counts[name] = Object.keys(records).length;
  }
}, true);

let blobs = 0;
for (const c of Object.values(data.creatives ?? {})) {
  const file = join(dir, 'uploads', c.storageKey);
  if (existsSync(file)) { await adapter.putBlob(c.storageKey, readFileSync(file)); blobs++; } else console.warn(`missing upload file for ${c.id}`);
}
console.log('Imported records:', counts, `\nImported files: ${blobs}`);
process.exit(0);
