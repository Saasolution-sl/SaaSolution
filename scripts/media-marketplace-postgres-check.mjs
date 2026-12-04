/** Validate migrations and concurrent booking against a fresh database on the local staging PostgreSQL. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const source=new URL(process.env.MEDIA_NETWORK_DATABASE_URL || 'postgresql://invalid');
assert.ok(['localhost','127.0.0.1'].includes(source.hostname) && /(?:test|sandbox)/.test(source.pathname));
assert.equal(process.env.MEDIA_MARKETPLACE_MODE,'sandbox');
const name='marketplace_verify_test_'+randomBytes(6).toString('hex');
const adminUrl=new URL(source);
adminUrl.pathname='/postgres';
const admin=new pg.Client({connectionString:adminUrl.toString(),ssl:false});
await admin.connect();
try { await admin.query('create database '+name); } finally { await admin.end(); }
const target=new URL(source); target.pathname='/'+name;
const env={...process.env,MN_TEST_STORAGE:'postgres',MEDIA_NETWORK_DATABASE_URL:target.toString(),MEDIA_NETWORK_DATABASE_SSL:'disable'};
function run(args) {
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']});
    let log='';
    child.stdout.on('data',chunk=>{log+=chunk;});
    child.stderr.on('data',chunk=>{log+=chunk;});
    child.on('error',reject);
    child.on('close',code=>code===0 ? resolve(log) : reject(new Error(log.replaceAll(target.toString(),'[private connection]').slice(-2500))));
  });
}
const dry=await run(['scripts/media-network-migrate.mjs','--dry-run']);
assert.ok(dry.includes('would apply 0001'));
const client=new pg.Client({connectionString:target.toString(),ssl:false});
await client.connect();
try {
  assert.equal((await client.query("select to_regclass('mn_migrations') as relation")).rows[0].relation,null);
  await Promise.all([run(['scripts/media-network-migrate.mjs']),run(['scripts/media-network-migrate.mjs'])]);
  const migrations=(await client.query('select count(*)::int as n from mn_migrations')).rows[0].n;
  console.log('Concurrent deployers applied',migrations,'migrations to',name);
  const started=Date.now();
  const tests=await run(['--test','lib/media-network/marketplace.test.ts']);
  console.log(tests.split(/\r?\n/).filter(line=>/^(?:#|ℹ) (tests|pass|fail|skipped)/.test(line)).join('\n'));
  console.log('Native database suite completed in',Date.now()-started,'ms. The verification database is retained.');
} finally { await client.end(); }

