#!/usr/bin/env node
/**
 * Applies db/migrations/*.sql, in order, to MEDIA_NETWORK_DATABASE_URL. Each file runs once (tracked in mn_migrations).
 *   MEDIA_NETWORK_DATABASE_URL=postgres://… node scripts/media-network-migrate.mjs [--dry-run]
 * Take a backup first. There is no automatic rollback; each migration documents its own.
 */
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';

const url = process.env.MEDIA_NETWORK_DATABASE_URL;
if (!url) { console.error('Set MEDIA_NETWORK_DATABASE_URL.'); process.exit(1); }
const dry = process.argv.includes('--dry-run');
const dir = new URL('../db/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const ssl = process.env.MEDIA_NETWORK_DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: process.env.MEDIA_NETWORK_DATABASE_SSL_INSECURE !== '1' };
const client = new pg.Client({ connectionString: url, ssl });
await client.connect();
try {
  await client.query('create table if not exists mn_migrations (name text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await client.query('select name from mn_migrations')).rows.map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) { console.log(`skip   ${f}`); continue; }
    if (dry) { console.log(`would apply ${f}`); continue; }
    await client.query(readFileSync(new URL(f, dir), 'utf8'));
    await client.query('insert into mn_migrations (name) values ($1)', [f]);
    console.log(`applied ${f}`);
  }
} finally {
  await client.end();
}
