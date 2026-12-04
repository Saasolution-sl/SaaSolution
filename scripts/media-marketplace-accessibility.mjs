/** Automated WCAG checks on real local marketplace screens at desktop and mobile widths. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { read, closeStorage } from '../lib/media-network/store.ts';

const origin=new URL(process.env.MEDIA_MARKETPLACE_ORIGIN || 'http://invalid');
assert.ok(process.env.MEDIA_MARKETPLACE_MODE==='sandbox' && ['localhost','127.0.0.1'].includes(origin.hostname));
const acceptance=JSON.parse(await readFile(join(process.env.MEDIA_NETWORK_DATA_DIR,'last-acceptance.json')));
const campaign=process.argv[2] ?? acceptance.campaign;
const email=await read(tx=>tx.get('campaigns',campaign)?.resumeEmail);
assert.ok(email?.endsWith('@example.com'),'Requires the isolated acceptance fixture');
const axe=await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
let issues=0;
try {
  const context=await browser.newContext();
  const api=async(action,data)=>{
    const response=await context.request.post(new URL('/api/media-network/portal/'+action,origin).href,{data,headers:{Origin:origin.origin}});
    assert.ok(response.ok());return response.json();
  };
  const {devCode}=await api('login',{email});
  await api('verify',{email,code:devCode});
  const page=await context.newPage();
  for(const [width,height] of [[1440,900],[390,844]]) {
    await page.setViewportSize({width,height});
    for(const prefix of ['/media-network','/es/media-network']) {
      for(const path of ['', '/advertise','/portal']) {
        const url = new URL(prefix + path, origin).href;
        if (path === '/advertise') {
          const label = prefix.startsWith('/es') ? 'Iniciar una campaña' : 'Start a campaign';
          await page.getByRole('link', {name: label, exact: true}).first().click();
          await page.waitForURL(url);
          await page.locator('.mn-wizard').waitFor();
        } else {
          await page.goto(url, {waitUntil:'networkidle',timeout:90000});
        }
        if(path==='/portal') await page.getByRole('button',{name:prefix.startsWith('/es')?'Abrir':'Open',exact:true}).first().click();
        await page.evaluate(axe);
        const violations=await page.evaluate(async()=>{
          const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
          return r.violations.map(v=>({rule:v.id,targets:v.nodes.map(n=>n.target.join(' ')).slice(0,4)}));
        });
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
        console.log(JSON.stringify({width,path:prefix+path,overflow,violations}));
        issues+=violations.length+Number(overflow);
      }
    }
  }
  if(issues) process.exitCode=1;
} finally { await browser.close();await closeStorage(); }

