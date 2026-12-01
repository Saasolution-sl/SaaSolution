import { z } from 'zod';
import { mailerReady, sendMail, staffInbox } from '@/lib/media-network/mailer';
import { confirmVerification } from '@/lib/media-network/service';
import { safeEqual, sha256 } from '@/lib/media-network/security';
import { transaction } from '@/lib/media-network/store';
import { draftTokenOf, emailEscape, fail, guard, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = guard(request, { bucket: 'mn-partner-verify', limit: 12 });
  if (blocked) return blocked;
  const { id } = await params;
  const body = await readJson(request, z.object({ code: z.string().regex(/^\d{6}$/) }));
  if (!body.ok) return body.response;
  const code = body.data.code;
  const token = draftTokenOf(request);
  const result = await transaction((tx) => {
    const a = tx.get('applications', id);
    if (!a || !token || !safeEqual(a.resumeTokenHash, sha256(token))) return 'invalid' as const;
    return confirmVerification(tx, id, code);
  });
  if (result !== 'ok') return fail(result, result === 'locked' ? 429 : 400);
  try {
    if (mailerReady()) {
      const a = await transaction((tx) => tx.get('applications', id)!);
      await sendMail({ to: staffInbox(), subject: `[Media Network] New partner application — ${emailEscape(String(a.data.company ?? ''))}`, text: `Application ${id} (${a.industry}) is verified and waiting for review in the admin console.` });
    }
  } catch { /* stored; staff will see it in the console */ }
  return json({ verified: true });
}
