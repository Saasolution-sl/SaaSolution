import { mailerReady, sendMail, usingDevOutbox } from '@/lib/media-network/mailer';
import { partnerSchema } from '@/lib/media-network/schemas';
import { createApplication, issueVerification } from '@/lib/media-network/service';
import { transaction } from '@/lib/media-network/store';
import { fail, guard, json, killed, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Media-partner application. Stored as pending until the contact's email is verified; reviewed by staff afterwards. */
export async function POST(request: Request) {
  const blocked = guard(request, { bucket: 'mn-partner', limit: 6 }) ?? killed();
  if (blocked) return blocked;
  if (!mailerReady()) return fail('mailNotConfigured', 503);
  const body = await readJson(request, partnerSchema, 32 * 1024);
  if (!body.ok) return body.response;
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
      subject: 'Your verification code — SaaSolution Media Network',
      text: `Your verification code is ${out.issued.code}. It expires in 15 minutes.\n\nThis confirms your email for your media-partner application. It does not create any commitment.\n\nSaaSolutions SL, Ceuta, Spain`,
    });
  } catch { return fail('delivery', 503); }
  return json({ id: out.id, resumeToken: out.resumeToken, ...(usingDevOutbox() ? { devCode: out.issued.code } : {}) }, 201);
}
