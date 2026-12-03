import { connect } from 'node:net';
import type { PlacementSpec } from './catalog.ts';

/**
 * Creative (advertising material) verification.
 *  1. Sniff the real file type from magic bytes — the declared MIME type and extension are never trusted.
 *  2. Extract pixel size (and video duration) without third-party parsers.
 *  3. Compare with the placement-specific specification and return human-readable issues.
 *  4. Malware scan via ClamAV (clamd) when configured; otherwise the file stays `pending_scan` and cannot be approved.
 * SVG and HTML are rejected outright (active content).
 */
export type Sniffed = { mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'video/mp4' | 'application/pdf'; width?: number; height?: number; durationSec?: number };

export function sniff(buf: Buffer): Sniffed | null {
  if (buf.length >= 24 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { mime: 'image/jpeg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return { mime: 'image/jpeg' };
  }
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { mime: 'image/webp', width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return { mime: 'image/webp', width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) }; }
    if (kind === 'VP8 ') return { mime: 'image/webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    return { mime: 'image/webp' };
  }
  if (buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp') return { mime: 'video/mp4', ...mp4Info(buf) };
  if (buf.length >= 5 && buf.toString('ascii', 0, 5) === '%PDF-') return { mime: 'application/pdf' };
  return null;
}

/** Minimal ISO-BMFF walk: finds mvhd (duration) and the first video tkhd (width/height as 16.16 fixed point). */
function mp4Info(buf: Buffer): { width?: number; height?: number; durationSec?: number } {
  const out: { width?: number; height?: number; durationSec?: number } = {};
  const walk = (start: number, end: number) => {
    let p = start;
    while (p + 8 <= end) {
      let size = buf.readUInt32BE(p);
      const type = buf.toString('ascii', p + 4, p + 8);
      let header = 8;
      if (size === 1 && p + 16 <= end) { size = Number(buf.readBigUInt64BE(p + 8)); header = 16; }
      if (size === 0) size = end - p;
      if (size < header || p + size > end) return;
      if (type === 'moov' || type === 'trak') walk(p + header, p + size);
      else if (type === 'mvhd') {
        const v = buf[p + header];
        const timescale = buf.readUInt32BE(p + header + (v === 1 ? 20 : 12));
        const dur = v === 1 ? Number(buf.readBigUInt64BE(p + header + 24)) : buf.readUInt32BE(p + header + 16);
        if (timescale) out.durationSec = dur / timescale;
      } else if (type === 'tkhd' && out.width === undefined) {
        const v = buf[p + header];
        const o = p + header + (v === 1 ? 88 : 76);
        const w = buf.readUInt32BE(o) / 65536;
        const h = buf.readUInt32BE(o + 4) / 65536;
        if (w > 0 && h > 0) { out.width = Math.round(w); out.height = Math.round(h); }
      }
      p += size;
    }
  };
  try { walk(0, buf.length); } catch { /* malformed: fall through with what we have */ }
  return out;
}

export type CreativeMeta = Sniffed & { bytes: number };

/** Returns an empty list when the file satisfies the placement spec. */
export function validateAgainstSpec(meta: CreativeMeta, spec: PlacementSpec): string[] {
  const issues: string[] = [];
  const isVideo = meta.mime === 'video/mp4';
  const isDoc = meta.mime === 'application/pdf';
  if (isDoc) return issues; // supporting documents are not displayed; they are reviewed by staff
  if (!spec.mimes.includes(meta.mime)) issues.push(`Format ${meta.mime} is not accepted for this placement.`);
  if (isVideo) {
    if (!spec.video) issues.push('Video is not accepted for this placement.');
    if (meta.bytes > spec.maxVideoBytes) issues.push(`Video is larger than ${Math.round(spec.maxVideoBytes / 1048576)} MB.`);
    if (meta.durationSec !== undefined && meta.durationSec > spec.maxVideoSeconds + 0.5) issues.push(`Video is longer than ${spec.maxVideoSeconds} seconds.`);
  } else if (meta.bytes > spec.maxImageBytes) {
    issues.push(`Image is larger than ${Math.round(spec.maxImageBytes / 1048576 * 10) / 10} MB.`);
  }
  if (meta.width && meta.height) {
    const ok = spec.sizes.some(([w, h]) => w === meta.width && h === meta.height);
    if (!ok) issues.push(`Size ${meta.width}×${meta.height} does not match an accepted size (${spec.sizes.map(([w, h]) => `${w}×${h}`).join(', ')}).`);
  } else if (!isVideo || meta.width === undefined) {
    issues.push('Could not read the pixel dimensions of this file.');
  }
  return issues;
}

/**
 * ClamAV scan over the clamd INSTREAM protocol. Configure MEDIA_NETWORK_CLAMD_HOST (and optionally _PORT).
 * Returns 'scan_failed' (never 'clean') on any error or timeout: the system fails closed.
 */
export function scanBuffer(buf: Buffer, timeoutMs = 15_000): Promise<'clean' | 'infected' | 'scan_failed' | 'pending_scan'> {
  // Local development only (refused in production): lets the full workflow run without a ClamAV daemon.
  if (process.env.MEDIA_MARKETPLACE_MODE !== 'sandbox' && process.env.MEDIA_NETWORK_SCAN_DEV_BYPASS === '1' && process.env.NODE_ENV !== 'production') return Promise.resolve('clean');
  const host = process.env.MEDIA_NETWORK_CLAMD_HOST;
  if (!host) return Promise.resolve('pending_scan');
  const port = Number(process.env.MEDIA_NETWORK_CLAMD_PORT || 3310);
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    let reply = '';
    const done = (r: 'clean' | 'infected' | 'scan_failed') => { socket.destroy(); resolve(r); };
    socket.setTimeout(timeoutMs, () => done('scan_failed'));
    socket.on('error', () => done('scan_failed'));
    socket.on('data', (d) => { reply += d.toString(); });
    socket.on('end', () => done(/OK\s*$/.test(reply.replace(/\0/g, '').trim()) ? 'clean' : /FOUND/.test(reply) ? 'infected' : 'scan_failed'));
    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
      for (let i = 0; i < buf.length; i += 64 * 1024) {
        const chunk = buf.subarray(i, i + 64 * 1024);
        const len = Buffer.alloc(4);
        len.writeUInt32BE(chunk.length);
        socket.write(len);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}

export const MAX_UPLOAD_BYTES = 110 * 1024 * 1024;
export const MAX_FILES_PER_CAMPAIGN = 12;

/** Filenames are never used as paths; this is for display only. */
export const safeDisplayName = (name: string) => name.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'file';
