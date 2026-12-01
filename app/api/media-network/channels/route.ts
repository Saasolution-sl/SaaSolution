import { channels } from '@/lib/media-network/catalog';
import { allChannelStatuses } from '@/lib/media-network/inventory';
import { read } from '@/lib/media-network/store';
import { json } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/** Public, read-only availability of every channel (no inventory detail, no pricing). */
export async function GET() {
  const statuses = await read((tx) => allChannelStatuses(tx));
  return json({ channels: channels.map((c) => ({ key: c.key, phase: c.phase, status: statuses[c.key] })) }, 200, { 'Cache-Control': 'public, max-age=30' });
}
