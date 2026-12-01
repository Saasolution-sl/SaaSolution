import { base, read, transaction } from '@/lib/media-network/store';
import { safeEqual, newId, sha256 } from '@/lib/media-network/security';
import { safeDisplayName } from '@/lib/media-network/creatives';
import { acceptUpload, documentMimes } from '@/lib/media-network/uploads';
import { audit } from '@/lib/media-network/audit';
import { draftTokenOf, fail, guard, json } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Photographs and technical documents for a partner application (images and PDF only). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = guard(request, { bucket: 'mn-partner-upload', limit: 30 });
  if (blocked) return blocked;
  const { id } = await params;
  const token = draftTokenOf(request);
  const allowed = await read((tx) => { const a = tx.get('applications', id); return Boolean(a && token && safeEqual(a.resumeTokenHash, sha256(token)) && a.emailVerified && a.fileIds.length < 12); });
  if (!allowed) return fail('notFound', 404);
  let file: File | null = null;
  try { const f = (await request.formData()).get('file'); file = f instanceof File ? f : null; } catch { return fail('unreadable', 400); }
  if (!file) return fail('unreadable', 400);
  const accepted = await acceptUpload(file, documentMimes);
  if (!accepted.ok) return fail(accepted.error, accepted.error === 'tooLarge' ? 413 : 400);
  if (accepted.scan === 'infected') return fail('infected', 422);
  const fileId = await transaction((tx) => {
    const a = tx.get('applications', id)!;
    const cid = newId('doc');
    tx.put('creatives', { ...base(a.tenantId, cid), campaignId: id, ownerOrgId: id, filename: safeDisplayName(file!.name), mime: accepted.sniffed.mime, bytes: accepted.buffer.length, sha256: accepted.sha256, storageKey: accepted.storageKey, width: accepted.sniffed.width, height: accepted.sniffed.height, scan: accepted.scan, review: 'pending', issues: [], scanAttempts: 0 });
    tx.put('applications', { ...a, fileIds: [...a.fileIds, cid] });
    audit(tx, { id: 'public', role: 'public' }, 'partner.file_uploaded', id, { mime: accepted.sniffed.mime });
    return cid;
  });
  return json({ id: fileId, scan: accepted.scan }, 201);
}
