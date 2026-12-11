/** Check the public homepage in every supported language, and the workspace when a sandbox fixture is supplied. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { mnLangs, mnPath, mnWorkspacePath } from '../lib/media-network/routes.ts';

const origin = new URL(process.env.MEDIA_MARKETPLACE_ORIGIN || 'http://127.0.0.1:3499');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
const failures = [];
const sizes = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];

async function checkPage(page, path, width) {
  await page.evaluate(axe);
  const violations = await page.evaluate(async () => {
    const { violations } = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return violations.map(v => ({ rule: v.id, targets: v.nodes.map(n => n.target.join(' ')).slice(0, 4) }));
  });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const result = { width, path, overflow, violations };
  console.log(JSON.stringify(result));
  if (violations.length || overflow) failures.push(result);
}

try {
  const page = await browser.newPage();
  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const lang of mnLangs) {
      const path = mnPath(lang, 'landing');
      await page.goto(new URL(path, origin).href, { waitUntil: 'networkidle', timeout: 90000 });
      await page.locator('form select[name=category]').waitFor();
      await checkPage(page, path, size.width);
    }
  }
  await page.close();

  if (process.env.MEDIA_MARKETPLACE_MODE === 'sandbox' && process.env.MEDIA_NETWORK_DATA_DIR) {
    const { read, closeStorage } = await import('../lib/media-network/store.ts');
    try {
      const campaign = process.argv[2] ?? JSON.parse(await readFile(join(process.env.MEDIA_NETWORK_DATA_DIR, 'last-acceptance.json'), 'utf8')).campaign;
      const email = await read(tx => tx.get('campaigns', campaign)?.resumeEmail);
      assert.ok(email?.endsWith('@example.com'), 'Requires the isolated acceptance fixture');
      const context = await browser.newContext();
      const api = async (action, data) => {
        const response = await context.request.post(new URL('/api/media-network/portal/' + action, origin).href, {
          data, headers: { Origin: origin.origin },
        });
        assert.ok(response.ok());
        return response.json();
      };
      const { devCode } = await api('login', { email });
      await api('verify', { email, code: devCode });
      const privatePage = await context.newPage();
      for (const size of sizes) {
        await privatePage.setViewportSize(size);
        for (const lang of ['en', 'es']) {
          const wizard = mnWorkspacePath(lang, 'advertise');
          await privatePage.goto(new URL(wizard, origin).href);
          await privatePage.locator('.mn-wizard').waitFor();
          await checkPage(privatePage, wizard, size.width);
          const portal = mnPath(lang, 'portal');
          await privatePage.goto(new URL(portal, origin).href);
          await privatePage.getByRole('button', { name: lang === 'es' ? 'Abrir' : 'Open', exact: true }).first().click();
          await checkPage(privatePage, portal, size.width);
        }
      }
    } finally { await closeStorage(); }
  }
  assert.equal(failures.length, 0, 'Accessibility or overflow errors');
} finally { await browser.close(); }
