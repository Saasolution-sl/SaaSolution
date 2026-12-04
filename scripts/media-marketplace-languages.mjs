/** Exercise the real language menu, public routes and booking entry point on local staging. */
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mnLangs, mnPath } from '../lib/media-network/routes.ts';

const origin = new URL(process.env.MEDIA_MARKETPLACE_ORIGIN || 'http://127.0.0.1:3499');
assert.ok(['127.0.0.1','localhost'].includes(origin.hostname));
const browser = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
  const page = await browser.newPage({ viewport: {width: 390, height: 844} });
  await page.goto(new URL('/media-network?source=language-check#main', origin).href);
  for (const lang of mnLangs) {
    await page.locator('.drive-language summary').click();
    await page.locator('.drive-language button').filter({has: page.locator('b', {hasText: new RegExp('^' + lang + '$', 'i')})}).click();
    await page.waitForURL(new URL(mnPath(lang, 'landing') + '?source=language-check#main', origin).href);
    const shell = page.locator('.mn[lang="' + lang + '"]');
    await shell.locator('.mn-h-hero h1').waitFor();
    assert.equal(await shell.getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
    const heading = (await shell.locator('h1').innerText()).trim();
    if (lang !== 'en') assert.ok(!heading.includes('Every screen'), lang);
    assert.deepEqual((await page.locator('link[hreflang]').evaluateAll(links => links.map(l => l.hreflang))).sort(), [...mnLangs, 'x-default'].sort());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), lang + ' homepage overflow');
    await shell.locator('.mn-h-cta a').first().click();
    await page.waitForURL(new URL(mnPath(lang, 'advertise'), origin).href);
    await shell.locator('.mn-wizard').waitFor();
    if (lang !== 'en') assert.ok(!(await shell.innerText()).includes('Company name'), lang + ' wizard');
    await shell.locator('.mn-nav a').last().click();
    await page.waitForURL(new URL(mnPath(lang, 'portal'), origin).href);
    await shell.locator('input[type=email]').waitFor();
    await page.goto(new URL(mnPath(lang, 'landing') + '?source=language-check#main', origin).href);
    console.log(lang, heading.replace(/\s+/g,' '));
  }
} finally { await browser.close(); }
