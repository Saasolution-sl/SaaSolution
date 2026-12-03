import {authenticateJob} from '@/lib/media-network/auth';
import {json,fail} from '@/lib/media-network/http';
import {runOperations} from '@/lib/media-network/marketplace-operations';
export const runtime='nodejs';
export async function POST(request:Request) {
  if(!authenticateJob(request)) return fail('unauthorized',401);
  try {return json(await runOperations());} catch {return fail('retry_reconciliation',503);}
}

