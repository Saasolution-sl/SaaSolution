import { verifyToken } from '@/lib/media-network/security';
import { read } from '@/lib/media-network/store';
import { readStored } from '@/lib/media-network/uploads';
import { fail } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Serves a stored creative only with a valid, unexpired HMAC signature (`?sig=`). Hardened: no sniffing, no scripts, no framing. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sig = new URL(request.url).searchParams.get('sig') ?? '';
  if (!verifyToken('media', id, sig)) return fail('forbidden', 403);
  const creative = await read((tx) => tx.get('creatives', id));
  if (!creative) return fail('notFound', 404);
  // Unscanned or infected files are never served, even with a valid signature.
  if (creative.scan === 'infected') return fail('forbidden', 403);
  try {
    const body = await readStored(creative.storageKey);
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': creative.mime,
        'Content-Length': String(body.length),
        'Content-Disposition': `${creative.mime === 'application/pdf' ? 'attachment' : 'inline'}; filename="${creative.filename.replace(/"/g, '')}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cross-Origin-Resource-Policy': 'cross-origin', // signed, expiring capability URL; partner sites embed it
        'Cache-Control': 'private, max-age=60',
      },
    });
  } catch { return fail('notFound', 404); }
}
