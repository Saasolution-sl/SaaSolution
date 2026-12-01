import { createHash, randomBytes } from 'node:crypto';
import { MAX_UPLOAD_BYTES, scanBuffer, sniff, type Sniffed } from './creatives.ts';
import { getBlob, putBlob } from './store.ts';
import type { Creative } from './records.ts';

export type Accepted = { ok: true; buffer: Buffer; sniffed: Sniffed; sha256: string; storageKey: string; scan: Creative['scan'] } | { ok: false; error: 'empty' | 'tooLarge' | 'type' };

/**
 * Validates and stores an upload privately (disk folder or PostgreSQL `blobs`, depending on the storage adapter) under a
 * random key; the original filename is only display metadata. Type comes from the file's bytes, never from the declared
 * MIME type or extension.
 */
export async function acceptUpload(file: File, allow: Sniffed['mime'][]): Promise<Accepted> {
  if (file.size === 0) return { ok: false, error: 'empty' };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: 'tooLarge' };
  const buffer = Buffer.from(await file.arrayBuffer());
  const sniffed = sniff(buffer);
  if (!sniffed || !allow.includes(sniffed.mime)) return { ok: false, error: 'type' };
  const storageKey = randomBytes(18).toString('base64url');
  await putBlob(storageKey, buffer);
  const scan = await scanBuffer(buffer);
  return { ok: true, buffer, sniffed, sha256: createHash('sha256').update(buffer).digest('hex'), storageKey, scan };
}

export const readStored = (storageKey: string) => {
  if (!/^[\w-]{20,40}$/.test(storageKey)) throw new Error('bad_key');
  return getBlob(storageKey);
};

export const creativeMimes: Sniffed['mime'][] = ['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'application/pdf'];
export const documentMimes: Sniffed['mime'][] = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
