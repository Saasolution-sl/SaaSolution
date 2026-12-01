import { draftSchema } from '@/lib/media-network/schemas';
import { createDraft } from '@/lib/media-network/service';
import { transaction } from '@/lib/media-network/store';
import { fail, guard, json, killed, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Creates a saved draft. The draft token returned is the only credential for resuming it (stored hashed). */
export async function POST(request: Request) {
  const blocked = guard(request, { bucket: 'mn-draft', limit: 10 }) ?? killed();
  if (blocked) return blocked;
  const body = await readJson(request, draftSchema);
  if (!body.ok) return body.response;
  try {
    const { campaign, draftToken } = await transaction((tx) => createDraft(tx, body.data.email, body.data.data as never));
    return json({ id: campaign.id, draftToken }, 201);
  } catch { return fail('server', 500); }
}
