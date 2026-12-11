import { workspaceAccess } from '@/lib/media-network/workspace-access';
import { channelDirectory,channelStatus } from '@/lib/media-network/inventory';
import { read } from '@/lib/media-network/store';
import { fail, json } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Authorised, read-only availability of every channel (no inventory detail, no pricing). */
export async function GET(request: Request) {
  const access = await workspaceAccess(request.headers, 'directory');
  if (!access.ok) return fail('unauthorized', access.status);
  const channels=await read(tx=>channelDirectory(tx).map(c=>({key:c.key,name:c.name,phase:c.phase,status:channelStatus(tx,c.key)})));
  return json({channels});
}
