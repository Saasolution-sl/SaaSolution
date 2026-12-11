import { workspaceAccess } from '@/lib/media-network/workspace-access';
import { interestSchema } from '@/lib/media-network/schemas';
import { interestAllowed } from '@/lib/media-network/service';
import { newId } from '@/lib/media-network/security';
import { audit } from '@/lib/media-network/audit';
import { base, transaction } from '@/lib/media-network/store';
import { fail, guard, json, readJson } from '@/lib/media-network/http';
import { NETWORK_TENANT } from '@/lib/media-network/types';

export const runtime = 'nodejs';

/** Registers interest in a channel that is not open yet. Consent is for being told about THIS channel only — it is not marketing consent. */
export async function POST(request: Request) {
  const access = await workspaceAccess(request.headers, 'directory');
  if (!access.ok) return fail('unauthorized', access.status);
  const blocked = guard(request, { bucket: 'mn-interest', limit: 8 });
  if (blocked) return blocked;
  const body = await readJson(request, interestSchema);
  if (!body.ok) return body.response;
  const d = body.data;
  if (d.website_hp) return json({ registered: true });
  const email = d.email.toLowerCase();
  const result = await transaction((tx) => {
    if (!interestAllowed(tx, d.channel)) return 'closed' as const;
    if (tx.list('interests', (i) => i.email === email && i.channelKey === d.channel).length === 0) {
      tx.put('interests', { ...base(NETWORK_TENANT, newId('int')), channelKey: d.channel, email, name: d.name, company: d.company, consent: true, locale: d.locale });
      audit(tx, { id: 'public', role: 'public' }, 'interest.registered', d.channel);
    }
    return 'ok' as const;
  });
  return result === 'ok' ? json({ registered: true }, 201) : fail('closed', 409);
}
