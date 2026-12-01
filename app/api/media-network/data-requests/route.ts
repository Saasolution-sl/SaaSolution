import { z } from 'zod';
import { audit } from '@/lib/media-network/audit';
import { mailerReady, sendMail, staffInbox } from '@/lib/media-network/mailer';
import { newId } from '@/lib/media-network/security';
import { base, transaction } from '@/lib/media-network/store';
import { guard, json, readJson } from '@/lib/media-network/http';
import { NETWORK_TENANT } from '@/lib/media-network/types';

export const runtime = 'nodejs';

/**
 * GDPR data-subject request (access / rectification / erasure). The request is only RECORDED; it reveals nothing.
 * Staff verify identity before exporting or erasing. Due within one month (GDPR art. 12(3)).
 */
export async function POST(request: Request) {
  const blocked = guard(request, { bucket: 'mn-dsr', limit: 4 });
  if (blocked) return blocked;
  const body = await readJson(request, z.object({ kind: z.enum(['access', 'erasure', 'rectification']), email: z.email().max(254), website_hp: z.string().max(100).optional() }));
  if (!body.ok) return body.response;
  if (body.data.website_hp) return json({ received: true });
  const dueBy = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const id = await transaction((tx) => {
    const rid = newId('dsr');
    tx.put('dataRequests', { ...base(NETWORK_TENANT, rid), kind: body.data.kind, email: body.data.email.toLowerCase(), status: 'open', dueBy });
    audit(tx, { id: 'public', role: 'public' }, 'privacy.request_received', rid, { kind: body.data.kind });
    return rid;
  });
  try { if (mailerReady()) await sendMail({ to: staffInbox(), subject: `[Media Network] Data request ${id} (${body.data.kind})`, text: `A ${body.data.kind} request was recorded (${id}). Verify the requester's identity, then handle it in the admin console. Due by ${dueBy.slice(0, 10)}.` }); } catch { /* recorded regardless */ }
  return json({ received: true, reference: id }, 201);
}
