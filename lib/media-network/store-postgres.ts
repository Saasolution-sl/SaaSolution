import type { CollectionName, Collections } from './records.ts';
import type { Adapter, Tx } from './store.ts';

/**
 * PostgreSQL storage adapter (schema: db/migrations/*.sql).
 *
 * The domain layer uses a synchronous transaction API (list/get/put/remove over in-memory collections). To keep it
 * unchanged this adapter, per transaction:
 *   1. BEGIN, and for writes take a transaction-scoped advisory lock — this serialises writers across ALL app instances;
 *   2. load a consistent snapshot of every table;
 *   3. run the callback against it, recording what it put/removed;
 *   4. write back ONLY the rows that changed (upsert / delete), then COMMIT. Any error rolls everything back.
 * Reads run in a REPEATABLE READ, READ ONLY transaction (consistent snapshot, no lock, no writes).
 *
 * Trade-off: each transaction reads whole tables, which is fine for the early phases (thousands of rows) and keeps
 * behaviour identical to the JSON adapter (the same test-suite runs against both). When a table outgrows this, replace
 * the hot paths with targeted queries — the domain code does not need to change.
 *
 * Column mapping is introspected from the live schema (camelCase ↔ snake_case); a record field with no column is an
 * error rather than silently dropped data.
 */
export type Queryable = { query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> };
export type Connection = { client: Queryable; release(): void };
export type PgSource = { acquire(): Promise<Connection> };

const tables: Record<CollectionName, string> = {
  bookings: 'marketplace_bookings', automation: 'marketplace_outbox', ledger: 'marketplace_ledger',observations:'marketplace_observations',packages:'marketplace_packages',
  channelConfig: 'channel_config', partners: 'partners', locations: 'locations', screens: 'screens', placements: 'placements',
  rateCards: 'rate_cards', campaigns: 'campaigns', creatives: 'creatives', applications: 'applications', interests: 'interests',
  quotes: 'quotes', invoices: 'invoices', leads: 'leads', suppression: 'suppression', outreach: 'outreach',
  verifications: 'verifications', events: 'events', dataRequests: 'data_requests', audit: 'audit', revocations: 'revocations',
};
/** Parents before children, so inserts satisfy foreign keys; deletes run in reverse. */
const writeOrder: CollectionName[] = [
  'channelConfig', 'partners', 'locations', 'screens', 'placements', 'rateCards', 'campaigns', 'creatives', 'applications', 'interests',
  'quotes', 'invoices', 'leads', 'suppression', 'outreach', 'verifications', 'events', 'dataRequests', 'revocations', 'audit',
  'bookings', 'automation', 'ledger','observations','packages',
];
const ADVISORY_LOCK = 727001;

type Column = { type: string; nullable: boolean };
type Columns = Map<string, Map<string, Column>>;

const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function toRecord(row: Record<string, unknown>, cols: Map<string, Column>) {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(row)) {
    if (raw === null || raw === undefined) continue;
    const type = cols.get(key)?.type;
    let v = raw;
    if (v instanceof Date) v = v.toISOString();
    else if (type === 'bigint' || type === 'numeric') v = Number(v);
    out[camel(key)] = v;
  }
  return out;
}

function upsertStatement(table: string, cols: Map<string, Column>, record: Record<string, unknown>) {
  const present = Object.keys(record).filter((k) => record[k] !== undefined && record[k] !== null);
  const names: string[] = [];
  const values: unknown[] = [];
  for (const key of present) {
    const col = snake(key);
    const info = cols.get(col);
    if (!info) throw new Error(`store-postgres: table ${table} has no column "${col}" for field "${key}"`);
    names.push(col);
    values.push(info.type === 'jsonb' ? JSON.stringify(record[key]) : record[key]);
  }
  // Fields that were removed from the record (e.g. a cleared reason) must be cleared in the row too.
  const cleared = [...cols].filter(([c, i]) => i.nullable && c !== 'id' && !names.includes(c)).map(([c]) => c);
  const placeholders = names.map((c, i) => (cols.get(c)!.type === 'jsonb' ? `$${i + 1}::jsonb` : `$${i + 1}`));
  const sets = [...names.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`), ...cleared.map((c) => `${c} = null`)];
  return {
    text: `insert into ${table} (${names.join(', ')}) values (${placeholders.join(', ')}) on conflict (id) do update set ${sets.join(', ')}`,
    values,
  };
}

export function createPostgresAdapter(source: PgSource, close?: () => Promise<void>): Adapter {
  let columns: Promise<Columns> | undefined;

  const getColumns = (client: Queryable): Promise<Columns> => (columns ??= (async () => {
    const { rows } = await client.query(
      'select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema = current_schema() and table_name = any($1::text[])',
      [Object.values(tables)],
    );
    const map: Columns = new Map();
    for (const r of rows) {
      const t = String(r.table_name);
      if (!map.has(t)) map.set(t, new Map());
      map.get(t)!.set(String(r.column_name), { type: String(r.data_type), nullable: r.is_nullable === 'YES' });
    }
    for (const t of Object.values(tables)) if (!map.has(t)) { columns = undefined; throw new Error(`store-postgres: table ${t} is missing — run scripts/media-network-migrate.mjs`); }
    return map;
  })());

  return {
    close,
    async run<T>(fn: (tx: Tx) => T | Promise<T>, write: boolean): Promise<T> {
      const { client, release } = await source.acquire();
      try {
        await client.query(write ? 'begin' : 'begin isolation level repeatable read read only');
        if (write) await client.query('select pg_advisory_xact_lock($1)', [ADVISORY_LOCK]);
        // Staff/system context: row-level security (if enabled for a non-owner role) lets the application see all rows.
        await client.query("select set_config('app.org_id', '', true)");
        const cols = await getColumns(client);

        const data = {} as { [K in CollectionName]: Map<string, Collections[K]> };
        const original = {} as Record<CollectionName, Map<string, string>>;
        for (const name of writeOrder) {
          const order = name === 'audit' ? 'seq' : 'created_at, id';
          const { rows } = await client.query(`select * from ${tables[name]} order by ${order}`);
          const map = new Map<string, Collections[typeof name]>();
          const snap = new Map<string, string>();
          for (const row of rows) { const rec = toRecord(row, cols.get(tables[name])!) as Collections[typeof name]; map.set(rec.id, rec); snap.set(rec.id, JSON.stringify(rec)); }
          (data as Record<string, unknown>)[name] = map;
          original[name] = snap;
        }

        const touched = new Map<CollectionName, Set<string>>();
        const removed = new Map<CollectionName, Set<string>>();
        const mark = (m: Map<CollectionName, Set<string>>, n: CollectionName, id: string) => { if (!m.has(n)) m.set(n, new Set()); m.get(n)!.add(id); };
        const tx: Tx = {
          list: (name, where) => ([...data[name].values()] as never[]).filter((r) => (where ? where(r) : true)),
          get: (name, id) => data[name].get(id) as never,
          put: (name, record) => { (data[name] as Map<string, unknown>).set(record.id, record); mark(touched, name, record.id); removed.get(name)?.delete(record.id); return record; },
          remove: (name, id) => { data[name].delete(id); mark(removed, name, id); touched.get(name)?.delete(id); },
        };

        const result = await fn(tx);

        if (write) {
          for (const name of writeOrder) {
            for (const id of touched.get(name) ?? []) {
              const record = data[name].get(id);
              if (!record) continue;
              const before = original[name].get(id);
              if (before === JSON.stringify(record)) continue; // unchanged
              if (name === 'audit' && before !== undefined) throw new Error('store-postgres: audit rows are append-only');
              const stmt = upsertStatement(tables[name], cols.get(tables[name])!, record as unknown as Record<string, unknown>);
              await client.query(stmt.text, stmt.values);
            }
          }
          for (const name of [...writeOrder].reverse()) {
            for (const id of removed.get(name) ?? []) {
              if (!original[name].has(id)) continue;
              await client.query(`delete from ${tables[name]} where id = $1`, [id]);
            }
          }
        }
        await client.query('commit');
        return result;
      } catch (e) {
        try { await client.query('rollback'); } catch { /* connection may already be gone */ }
        throw e;
      } finally {
        release();
      }
    },

    async putBlob(key: string, data: Buffer) {
      const { client, release } = await source.acquire();
      try { await client.query('insert into blobs (key, data) values ($1, $2) on conflict (key) do nothing', [key, data]); } finally { release(); }
    },

    async getBlob(key: string) {
      const { client, release } = await source.acquire();
      try {
        const { rows } = await client.query('select data from blobs where key = $1', [key]);
        if (!rows[0]) throw Object.assign(new Error('blob_not_found'), { code: 'ENOENT' });
        return Buffer.from(rows[0].data as Uint8Array);
      } finally { release(); }
    },
  };
}

/** A single connection (e.g. PGlite) shared safely: acquisitions are queued so transactions never interleave. */
export function singleConnectionSource(client: Queryable): PgSource {
  let tail: Promise<void> = Promise.resolve();
  return {
    acquire() {
      let free!: () => void;
      const gate = new Promise<void>((r) => { free = r; });
      const ready = tail.then(() => ({ client, release: free }));
      tail = tail.then(() => gate);
      return ready;
    },
  };
}

/** Production source: a pg Pool built from MEDIA_NETWORK_DATABASE_URL (TLS on by default; `...SSL=disable` for local dev only). */
export function createPostgresAdapterFromEnv(): Adapter {
  let pool: import('pg').Pool | undefined;
  return createPostgresAdapter({
    async acquire() {
      if (!pool) {
        // Loaded by Node at runtime (not bundled): keeps the driver out of the Next bundle; `pg` must be in node_modules.
        const { Pool } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ 'pg');
        const ssl = process.env.MEDIA_NETWORK_DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: process.env.MEDIA_NETWORK_DATABASE_SSL_INSECURE !== '1' };
        pool = new Pool({ connectionString: process.env.MEDIA_NETWORK_DATABASE_URL, max: Number(process.env.MEDIA_NETWORK_DATABASE_POOL) || 10, ssl });
      }
      const c = await pool.connect();
      return { client: c as unknown as Queryable, release: () => c.release() };
    },
  }, async () => { await pool?.end(); pool = undefined; });
}
