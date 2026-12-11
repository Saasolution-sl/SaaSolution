import { z } from 'zod';
import { fail, guard, json, readJson } from '@/lib/media-network/http';
import { signToken } from '@/lib/media-network/security';
import { authDraft } from '@/lib/media-network/service';
import { read } from '@/lib/media-network/store';
import { DRAFT_COOKIE, scopedCookie, STAFF_TTL } from '@/lib/media-network/workspace-access';

export async function POST(request:Request) {
  const block = guard(request,{bucket:'resume-workspace',limit:20});
  if (block) return block;
  const body = await readJson(request,z.object({id:z.string().max(80),token:z.string().min(20).max(200)}),1024);
  if (!body.ok) return body.response;
  const grant = await read(tx => {
    const draft = authDraft(tx,body.data.id,body.data.token);
    if (!draft || draft.status !== 'draft') return;
    return draft.id + '.' + signToken('resume-workspace',draft.draftTokenHash,Date.now() + STAFF_TTL * 1000);
  });
  return grant ? json({ok:true},200,{'Set-Cookie':scopedCookie(DRAFT_COOKIE,grant,STAFF_TTL)}) : fail('unauthorized',401);
}

