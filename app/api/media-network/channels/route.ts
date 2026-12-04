import { channelDirectory,channelStatus } from '@/lib/media-network/inventory';
import { read } from '@/lib/media-network/store';
import { json } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Public, read-only availability of every channel (no inventory detail, no pricing). */
export async function GET() {
  const channels=await read(tx=>channelDirectory(tx).map(c=>({key:c.key,name:c.name,phase:c.phase,status:channelStatus(tx,c.key)})));
  return json({channels},200,{ 'Cache-Control': 'public, max-age=30' });
}
