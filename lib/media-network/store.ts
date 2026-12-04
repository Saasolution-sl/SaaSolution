import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { CollectionName, Collections } from './records.ts';
import { createPostgresAdapterFromEnv } from './store-postgres.ts';

/**
 * Storage. Domain code talks to `transaction()` / `read()` only; behind them sits one of two adapters:
 *
 *  - JSON file (default, no extra infrastructure): one document + private upload files on a persistent disk.
 *  - PostgreSQL (set MEDIA_NETWORK_DATABASE_URL): see store-postgres.ts. Required for serverless / multi-instance hosting.
 *
 * Both give the same guarantees: each transaction is isolated and serialised, and writes happen only if the callback
 * does not throw.
 */
export type Tx = {
  list<K extends CollectionName>(name: K, where?: (r: Collections[K]) => boolean): Collections[K][];
  get<K extends CollectionName>(name: K, id: string): Collections[K] | undefined;
  put<K extends CollectionName>(name: K, record: Collections[K]): Collections[K];
  remove(name: CollectionName, id: string): void;
};

export type Adapter = {
  run<T>(fn: (tx: Tx) => T | Promise<T>, write: boolean): Promise<T>;
  /** Private binary storage for uploaded files (never served directly). */
  putBlob(key: string, data: Buffer): Promise<void>;
  getBlob(key: string): Promise<Buffer>;
  /** Release connections (scripts and tests; a long-running server never needs this). */
  close?(): Promise<void>;
};

export const collectionNames: CollectionName[] = [
  'channelConfig', 'partners', 'locations', 'screens', 'placements', 'rateCards', 'campaigns', 'creatives',
  'applications', 'interests', 'quotes', 'invoices', 'leads', 'suppression', 'outreach', 'verifications',
  'events', 'dataRequests', 'audit', 'revocations',
  'bookings', 'automation', 'ledger','observations','packages',
];

/* ---------------- JSON-file adapter ---------------- */
type Data = { [K in CollectionName]: Record<string, Collections[K]> };
const emptyData = (): Data => Object.fromEntries(collectionNames.map((n) => [n, {}])) as Data;

export const dataDir = () => process.env.MEDIA_NETWORK_DATA_DIR || join(process.cwd(), '.data', 'media-network');
const dbFile = () => join(dataDir(), 'db.json');
const uploadsDir = () => join(dataDir(), 'uploads');
const blobPath = (key: string) => {
  if (!/^[\w-]{20,40}$/.test(key)) throw new Error('bad_key');
  return join(uploadsDir(), key);
};

let cache: { file: string; data: Data } | undefined;
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<Data> {
  const file = dbFile();
  if (cache?.file === file) return cache.data;
  let data = emptyData();
  try { data = { ...data, ...JSON.parse(await readFile(file, 'utf8')) }; } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  cache = { file, data };
  return data;
}

async function persist(data: Data) {
  const file = dbFile();
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(data), { mode: 0o600 });
  await rename(tmp, file);
}

const jsonAdapter: Adapter = {
  run<T>(fn: (tx: Tx) => T | Promise<T>, write: boolean): Promise<T> {
    const run = queue.then(async () => {
      const data = await load();
      const snapshot = write ? structuredClone(data) : undefined;
      const tx: Tx = {
        list: (name, where) => (Object.values(data[name]) as never[]).filter((r) => (where ? where(r) : true)),
        get: (name, id) => data[name][id] as never,
        put: (name, record) => { (data[name] as Record<string, unknown>)[record.id] = record; return record; },
        remove: (name, id) => { delete data[name][id]; },
      };
      try {
        const result = await fn(tx);
        if (write) await persist(data);
        return result;
      } catch (e) {
        if (snapshot) cache = { file: dbFile(), data: snapshot };
        throw e;
      }
    });
    queue = run.catch(() => undefined);
    return run;
  },
  async putBlob(key, data) {
    await mkdir(uploadsDir(), { recursive: true });
    await writeFile(blobPath(key), data, { mode: 0o600 });
  },
  getBlob: (key) => readFile(blobPath(key)),
};

/* ---------------- adapter selection ---------------- */
let override: Adapter | undefined;
let fromEnv: Adapter | undefined;

/** Tests/tools may inject an adapter (e.g. PostgreSQL over PGlite). Pass undefined to restore the default. */
export function setAdapter(adapter: Adapter | undefined) { override = adapter; }

function active(): Adapter {
  if (override) return override;
  if (process.env.MEDIA_NETWORK_DATABASE_URL) return (fromEnv ??= createPostgresAdapterFromEnv());
  return jsonAdapter;
}

export const storageKind = () => (override ? 'custom' : process.env.MEDIA_NETWORK_DATABASE_URL ? 'postgres' : 'json-file');

/** Run `fn` as an isolated, serialised transaction; changes are persisted only if `fn` does not throw. */
export const transaction = <T>(fn: (tx: Tx) => T | Promise<T>, options: { write?: boolean } = {}): Promise<T> =>
  active().run(fn, options.write !== false);

/** Read-only convenience; never observes a half-applied transaction and cannot write. */
export const read = <T>(fn: (tx: Tx) => T): Promise<T> =>
  active().run((tx) => fn({ ...tx, put: () => { throw new Error('read-only'); }, remove: () => { throw new Error('read-only'); } }), false);

/** Close the active adapter's connections so short-lived processes can exit. */
export async function closeStorage() { await fromEnv?.close?.(); fromEnv = undefined; await override?.close?.(); }

export const putBlob = (key: string, data: Buffer) => active().putBlob(key, data);
export const getBlob = (key: string) => active().getBlob(key);

export function resetCacheForTests() { cache = undefined; queue = Promise.resolve(); }

export const nowIso = () => new Date().toISOString();
export function base(tenantId: string, id: string, demo?: boolean) {
  const at = nowIso();
  return { id, tenantId, createdAt: at, updatedAt: at, ...(demo ? { demo: true } : {}) };
}
