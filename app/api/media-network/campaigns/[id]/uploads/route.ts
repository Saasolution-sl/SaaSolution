import { MAX_FILES_PER_CAMPAIGN, MAX_UPLOAD_BYTES } from '@/lib/media-network/creatives';
import { authDraft, registerCreative } from '@/lib/media-network/service';
import { read, transaction } from '@/lib/media-network/store';
import { acceptUpload, creativeMimes } from '@/lib/media-network/uploads';
import { draftTokenOf, fail, guard, json } from '@/lib/media-network/http';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

/** Accepts one file (multipart field "file"). Verified by bytes, size-limited, stored privately, malware-scanned. */
export async function POST(request: Request, { params }: Ctx) {
  const blocked = guard(request, { bucket: 'mn-upload', limit: 40 });
  if (blocked) return blocked;
  if (Number(request.headers.get('content-length') || '0') > MAX_UPLOAD_BYTES + 64 * 1024) return fail('tooLarge', 413);
  const { id } = await params;
  const ok = await read((tx) => { const c = authDraft(tx, id, draftTokenOf(request)); return c && c.status === 'draft' ? c.creativeIds.length : null; });
  if (ok === null) return fail('notFound', 404);
  if (ok >= MAX_FILES_PER_CAMPAIGN) return fail('tooManyFiles', 409);

  let file: File | null = null;
  try { const form = await request.formData(); const f = form.get('file'); file = f instanceof File ? f : null; } catch { return fail('unreadable', 400); }
  if (!file) return fail('unreadable', 400);

  const accepted = await acceptUpload(file, creativeMimes);
  if (!accepted.ok) return fail(accepted.error, accepted.error === 'tooLarge' ? 413 : 400);
  if (accepted.scan === 'infected') return fail('infected', 422);

  const creative = await transaction((tx) => {
    const c = authDraft(tx, id, draftTokenOf(request));
    if (!c || c.status!=='draft' || c.creativeIds.length>=MAX_FILES_PER_CAMPAIGN) return null;
    return registerCreative(tx, c, { filename: file!.name, storageKey: accepted.storageKey, sha256: accepted.sha256, meta: { ...accepted.sniffed, bytes: accepted.buffer.length }, scan: accepted.scan });
  });
  if (!creative) return fail('notFound', 404);
  return json({ id: creative.id, filename: creative.filename, mime: creative.mime, bytes: creative.bytes, width: creative.width, height: creative.height, issues: creative.issues, scan: creative.scan }, 201);
}

export async function DELETE(request: Request, { params }: Ctx) {
  const blocked = guard(request, { bucket: 'mn-upload-del', limit: 60 });
  if (blocked) return blocked;
  const { id } = await params;
  const creativeId = new URL(request.url).searchParams.get('creativeId') ?? '';
  const done = await transaction((tx) => {
    const c = authDraft(tx, id, draftTokenOf(request));
    if (!c || c.status !== 'draft' || !c.creativeIds.includes(creativeId)) return false;
    tx.remove('creatives', creativeId);
    tx.put('campaigns', { ...c, creativeIds: c.creativeIds.filter((x) => x !== creativeId) });
    return true;
  });
  return done ? json({ removed: true }) : fail('notFound', 404);
}
