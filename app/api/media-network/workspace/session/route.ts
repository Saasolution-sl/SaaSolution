import { authenticate } from '@/lib/media-network/auth';
import { fail, guard, json } from '@/lib/media-network/http';
import { scopedCookie, signWorkspace, STAFF_COOKIE, STAFF_TTL } from '@/lib/media-network/workspace-access';

export async function POST(request: Request) {
  const blocked = guard(request, {bucket:'workspace-signin', limit:30});
  if (blocked) return blocked;
  const auth = authenticate(request);
  if (!auth.ok) return fail(auth.error, auth.status);
  const {id, name, role} = auth.principal;
  return json({id, name, role}, 200, {'Set-Cookie': scopedCookie(STAFF_COOKIE, signWorkspace(id), STAFF_TTL)});
}

export async function DELETE(request: Request) {
  const blocked = guard(request, {bucket:'workspace-signout', limit:60});
  if (blocked) return blocked;
  return json({ok:true}, 200, {'Set-Cookie': scopedCookie(STAFF_COOKIE, '', 0)});
}

