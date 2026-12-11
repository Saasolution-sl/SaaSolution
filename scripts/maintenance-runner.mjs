import { writeFile } from 'node:fs/promises';
const endpoint = process.env.MEDIA_NETWORK_SWEEP_URL || 'http://web:3000/api/media-network/jobs/sweep';
const secret = process.env.MEDIA_NETWORK_JOB_SECRET;
if (!secret || secret.length < 24) throw new Error('Scheduler secret is required.');
let stopping = false;
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => { stopping = true; });
while (!stopping) {
  try {
    const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: 'Bearer ' + secret }, signal: AbortSignal.timeout(55000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    await writeFile('/tmp/last-success', String(Date.now()));
    console.log(new Date().toISOString(), 'Maintenance succeeded');
  } catch {
    // No headers, secrets, customer records or response bodies in container logs.
    console.error(new Date().toISOString(), 'Maintenance failed; inspect backend health and job alerts.');
  }
  if (!stopping) await new Promise(resolve => setTimeout(resolve, 60000));
}

