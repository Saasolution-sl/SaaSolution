import { authDraft, saveDraft } from '@/lib/media-network/service';
import { read, transaction } from '@/lib/media-network/store';
import { draftTokenOf, fail, guard, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

const view = (c: NonNullable<ReturnType<typeof authDraft>>, creatives: { id: string; filename: string; mime: string; bytes: number; width?: number; height?: number; issues: string[]; scan: string }[]) => ({
  id: c.id, status: c.status, emailVerified: c.emailVerified, email: c.resumeEmail, data: c.data, creatives,
});

export async function GET(request: Request, { params }: Ctx) {
  const blocked = guard(request, { bucket: 'mn-draft-read', limit: 120, origin: false });
  if (blocked) return blocked;
  const { id } = await params;
  const out = await read((tx) => {
    const c = authDraft(tx, id, draftTokenOf(request));
    if (!c) return null;
    return view(c, c.creativeIds.map((x) => tx.get('creatives', x)).filter((x): x is NonNullable<typeof x> => Boolean(x)));
  });
  return out ? json(out) : fail('notFound', 404);
}

export async function PUT(request: Request, { params }: Ctx) {
  const blocked = guard(request, { bucket: 'mn-draft-save', limit: 120 });
  if (blocked) return blocked;
  const { id } = await params;
  const body = await readJson<{ data: Record<string, unknown> }>(request);
  if (!body.ok) return body.response;
  if (typeof body.data.data !== 'object' || body.data.data === null) return fail('unreadable', 400);
  try {
    const out = await transaction((tx) => {
      const c = authDraft(tx, id, draftTokenOf(request));
      if (!c) return null;
      const saved = saveDraft(tx, c, body.data.data as never);
      return view(saved, []);
    });
    return out ? json({ id: out.id, emailVerified: out.emailVerified }) : fail('notFound', 404);
  } catch (e) {
    return (e as Error).message === 'not_editable' ? fail('notEditable', 409) : fail('server', 500);
  }
}
