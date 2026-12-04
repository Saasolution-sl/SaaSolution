/** Restore a consistent copy of the isolated Docker staging database and verify every public table. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import pg from 'pg';

const source=new URL(process.env.MEDIA_NETWORK_DATABASE_URL || 'postgresql://invalid');
assert.ok(process.env.MEDIA_MARKETPLACE_MODE==='sandbox' && ['localhost','127.0.0.1'].includes(source.hostname)
  && source.pathname==='/marketplace_test' && source.port==='59981','Requires the isolated staging database');
const name='marketplace_recovery_'+randomBytes(6).toString('hex');
const archive='/tmp/'+name+'.dump';
const run=promisify(execFile);
const docker=(...args)=>run('docker',['exec','sm-marketplace-postgres-test',...args],{windowsHide:true});
const original=new pg.Client({connectionString:source.href,ssl:false});
await original.connect();
try {
  await original.query('begin isolation level repeatable read read only');
  const snapshot=(await original.query('select pg_export_snapshot() as id')).rows[0].id;
  await docker('sh','-c','umask 077; exec pg_dump "$@"','sh','-U','postgres','-Fc','--snapshot',snapshot,'-f',archive,'marketplace_test');
  await docker('createdb','-U','postgres',name);
  await docker('pg_restore','--exit-on-error','--single-transaction','-U','postgres','-d',name,archive);
  const target=new URL(source);target.pathname='/'+name;
  const recovered=new pg.Client({connectionString:target.href,ssl:false});
  await recovered.connect();
  try {
    const list="select tablename from pg_tables where schemaname='public' order by tablename";
    const tables=(await original.query(list)).rows;
    assert.deepEqual((await recovered.query(list)).rows,tables);
    for(const {tablename} of tables) {
      assert.match(tablename,/^[a-z_]+$/);
      const query="select count(*) as n, md5(string_agg(h,'' order by h)) as checksum from (select md5(to_jsonb(t)::text) h from "+tablename+" t) hashes";
      const [a,b]=await Promise.all([original.query(query),recovered.query(query)]);
      assert.deepEqual(a.rows,b.rows,tablename);
    }
    console.log('PASS restored and matched',tables.length,'tables including bookings, approvals, media blobs, payments, proof, audit and ledger in',name);
  } finally {await recovered.end();}
  await original.query('commit');
} finally {await original.end();}

