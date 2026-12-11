import { workspaceAccess } from '@/lib/media-network/workspace-access';
import { verificationMail } from '@/lib/media-network/verification-mail';
import { mailerReady, sendMail, usingDevOutbox } from '@/lib/media-network/mailer';
import { partnerSchema } from '@/lib/media-network/schemas';
import { createApplication, issueVerification } from '@/lib/media-network/service';
import { transaction } from '@/lib/media-network/store';
import { fail, guard, json, killed, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Media-partner application. Stored as pending until the contact's email is verified; reviewed by staff afterwards. */
export async function POST(request: Request) {
  const access = await workspaceAccess(request.headers, 'partners');
  if (!access.ok) return fail('unauthorized', access.status);
  const blocked = guard(request, { bucket: 'mn-partner', limit: 6 }) ?? killed();
  if (blocked) return blocked;
  if (!mailerReady()) return fail('mailNotConfigured', 503);
  const body = await readJson(request, partnerSchema, 32 * 1024);
  if (!body.ok) return body.response;
  if (access.email && access.email !== body.data.email.toLowerCase()) return fail('forbidden', 403);
  const input = body.data;
  if (input.website_hp) return json({ id: 'received', resumeToken: 'x' }, 201); // honeypot: bots learn nothing
  const age = Date.now() - input.startedAt;
  if (age < 4_000 || age > 6 * 60 * 60_000) return fail('stale', 400);

  const out = await transaction((tx) => {
    const { application, resumeToken } = createApplication(tx, input);
    return { id: application.id, resumeToken, issued: issueVerification(tx, 'partner', application.id, input.email) };
  });
  if ('error' in out.issued) return fail('tooManyCodes', 429);
  try {
    await sendMail({
      to: input.email,
      ...verificationMail(input.locale ?? 'en', out.issued.code, 'verification'),
    });
  } catch { return fail('delivery', 503); }
  return json({ id: out.id, resumeToken: out.resumeToken, ...(usingDevOutbox() ? { devCode: out.issued.code } : {}) }, 201);
}
