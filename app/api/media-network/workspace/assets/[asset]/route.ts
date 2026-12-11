import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fail } from '@/lib/media-network/http';
import { workspaceAccess, type WorkspaceScope } from '@/lib/media-network/workspace-access';

const assets = new Map<string, WorkspaceScope>([
  ['admin','admin'], ['portal','portal'], ['advertise','advertise'], ['partners','partners'], ['interest','directory'],
]);

export async function GET(request: Request, {params}: {params: Promise<{asset:string}>}) {
  const {asset} = await params;
  const scope = assets.get(asset);
  if (!scope) return fail('notFound',404);
  const access = await workspaceAccess(request.headers, scope);
  if (!access.ok) return fail('unauthorized', access.status);
  const body = await readFile(join(process.cwd(), '.media-workspace', asset + '.js'));
  return new Response(body, {headers:{
    'Content-Type':'text/javascript; charset=utf-8', 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin', Vary:'Cookie, Authorization',
  }});
}

