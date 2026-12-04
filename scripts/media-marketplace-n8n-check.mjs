/** Run the exported job once with the VPS's installed n8n image and disposable CLI storage. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const origin = new URL(process.env.MEDIA_MARKETPLACE_ORIGIN || 'http://invalid');
const secret = process.env.MEDIA_NETWORK_JOB_SECRET;
assert.ok(process.env.MEDIA_MARKETPLACE_MODE === 'sandbox' && secret?.length >= 24);
assert.ok(origin.protocol === 'http:' && ['localhost','127.0.0.1'].includes(origin.hostname));
assert.equal(process.argv[2], 'vps', 'Specify the authorized SSH host alias vps');
const path = '/api/media-network/v1/operations';
const token = randomBytes(32).toString('hex');
let completed = 0;
const bridge = createServer(async (req,res) => {
  const given = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from('Bearer '+token);
  if (req.url !== path || req.method !== 'POST' || given.length !== expected.length || !timingSafeEqual(given,expected)) {
    res.writeHead(403).end(); return;
  }
  try {
    const response = await fetch(new URL(path,origin),{method:'POST',headers:{Authorization:'Bearer '+secret},signal:AbortSignal.timeout(45000)});
    const result = await response.json();
    if (response.ok && Number.isInteger(result.processed) && Number.isInteger(result.reconciled)) completed++;
    res.writeHead(response.status,{'Content-Type':'application/json'}).end(JSON.stringify(result));
  } catch { res.writeHead(502).end(); }
});
await new Promise((resolve,reject) => bridge.once('error',reject).listen(0,'127.0.0.1',resolve));
try {
  const remotePort = randomInt(40000,49000);
  const localPort = bridge.address().port;
  const workflow = JSON.parse(await readFile(new URL('../deployment/n8n/saasolution-media-staging.json',import.meta.url)));
  assert.equal(workflow.active,false);
  const job = workflow.nodes.find(n=>n.type==='n8n-nodes-base.httpRequest');
  assert.equal(job.parameters.genericAuthType,'httpHeaderAuth');
  job.parameters.url = 'http://127.0.0.1:'+remotePort+path;
  job.credentials = {httpHeaderAuth:{id:'smTestCredential',name:'Temporary staging job'}};
  workflow.id='smTestWorkflow';
  const credential = {id:'smTestCredential',name:'Temporary staging job',type:'httpHeaderAuth',data:{name:'Authorization',value:'Bearer '+token}};
  const commands = [
    'umask 077',
    "node -e 'const fs=require(\"fs\"); const data=JSON.parse(fs.readFileSync(0,\"utf8\")); for(const name of [\"credentials\",\"workflows\"]) fs.writeFileSync(\"/tmp/\"+name+\".json\",JSON.stringify(data[name]));'",
    'n8n import:credentials --input=/tmp/credentials.json >/tmp/import-credential.log 2>&1 || { echo credential-import-failed; exit 1; }',
    'n8n import:workflow --input=/tmp/workflows.json >/tmp/import-workflow.log 2>&1 || { echo workflow-import-failed; tail -n 3 /tmp/import-workflow.log; exit 1; }',
    'n8n execute --id smTestWorkflow >/tmp/execute.log 2>&1 || { echo workflow-execution-failed; tail -n 6 /tmp/execute.log; exit 1; }',
    'echo workflow-executed'
  ].join('\n');
  const shQuote = value => "'"+value.replaceAll("'","'\\''")+"'";
  const remote = 'set -eu; image=$(docker inspect --format '+shQuote('{{.Image}}')+' ca-n8n); '+
    'docker run --rm --pull=never -i --network host --memory 1g --cpus=1 --cap-drop=ALL --security-opt=no-new-privileges '+
    '--read-only --tmpfs /tmp:rw,nosuid,nodev,size=160m --tmpfs /home/node/.n8n:rw,nosuid,nodev,uid=1000,gid=1000,size=192m '+
    '-e DB_TYPE=sqlite -e N8N_DIAGNOSTICS_ENABLED=false -e N8N_RUNNERS_BROKER_PORT='+(remotePort+1)+
    ' --entrypoint sh "$image" -ec '+shQuote(commands);
  const ssh = spawn('ssh',['-T','-o','BatchMode=yes','-o','ConnectTimeout=10','-o','ExitOnForwardFailure=yes',
    '-R','127.0.0.1:'+remotePort+':127.0.0.1:'+localPort,'vps',remote],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  let output='';
  for (const stream of [ssh.stdout,ssh.stderr]) stream.on('data',chunk=>{output=(output+chunk).slice(-4096);});
  ssh.stdin.on('error',()=>{});
  ssh.stdin.end(JSON.stringify({workflows:[workflow],credentials:[credential]}));
  const timeout = setTimeout(()=>ssh.kill(),180000);
  let code;
  try { code=await new Promise((resolve,reject)=>{ssh.once('error',reject);ssh.once('close',resolve);}); }
  finally {clearTimeout(timeout);}
  if(code!==0) throw new Error(output.replaceAll(token,'[redacted]').slice(-1200));
  assert.ok(completed>0,'Expected a successful call to the authorized sandbox operations endpoint');
  console.log('PASS imported credential and workflow into temporary storage, executed the n8n HTTP node and received an authenticated 200 from sandbox operations.');
} finally { await new Promise(resolve=>bridge.close(resolve)); }

