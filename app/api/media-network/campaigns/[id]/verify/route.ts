import { z } from 'zod';
import { mailerReady, sendMail, usingDevOutbox } from '@/lib/media-network/mailer';
import { authDraft, confirmVerification, issueVerification } from '@/lib/media-network/service';
import { transaction } from '@/lib/media-network/store';
import { draftTokenOf, fail, guard, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('send'), locale: z.enum(['en', 'es']).default('en') }),
  z.object({ action: z.literal('confirm'), code: z.string().regex(/^\d{6}$/) }),
]);

/** Step 1 emails a 6-digit code to the draft's contact address; step 2 confirms it. Codes are hashed, expire in 15 min, and lock after 5 wrong tries. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = guard(request, { bucket: 'mn-verify', limit: 12 });
  if (blocked) return blocked;
  const { id } = await params;
  const body = await readJson(request, bodySchema);
  if (!body.ok) return body.response;

  if (body.data.action === 'confirm') {
    const code = body.data.code;
    const result = await transaction((tx) => (authDraft(tx, id, draftTokenOf(request)) ? confirmVerification(tx, id, code) : 'invalid' as const));
    return result === 'ok' ? json({ verified: true }) : fail(result, result === 'locked' ? 429 : 400);
  }

  if (!mailerReady()) return fail('mailNotConfigured', 503);
  const locale = body.data.locale;
  const issued = await transaction((tx) => {
    const c = authDraft(tx, id, draftTokenOf(request));
    return c ? { email: c.resumeEmail, result: issueVerification(tx, 'campaign', id, c.resumeEmail) } : null;
  });
  if (!issued) return fail('notFound', 404);
  if ('error' in issued.result) return fail('tooManyCodes', 429);
  const es = locale === 'es';
  try {
    await sendMail({
      to: issued.email,
      subject: es ? 'Su código de verificación — SaaSolution Media Network' : 'Your verification code — SaaSolution Media Network',
      text: es
        ? `Su código de verificación es ${issued.result.code}. Caduca en 15 minutos.\n\nSi no ha solicitado este código, ignore este mensaje.\n\nSaaSolutions SL, Ceuta, España`
        : `Your verification code is ${issued.result.code}. It expires in 15 minutes.\n\nIf you did not request this code, ignore this message.\n\nSaaSolutions SL, Ceuta, Spain`,
    });
  } catch { return fail('delivery', 503); }
  // Development without SMTP only: expose the code so the flow can be exercised. Never in production.
  return json({ sent: true, ...(usingDevOutbox() ? { devCode: issued.result.code } : {}) });
}
