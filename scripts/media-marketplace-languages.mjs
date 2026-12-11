/** Exercise the public language menu, metadata and enquiry links on local staging. */
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mnLangs, mnPath } from '../lib/media-network/routes.ts';

const origin = new URL(process.env.MEDIA_MARKETPLACE_ORIGIN || 'http://127.0.0.1:3499');
assert.ok(['127.0.0.1', 'localhost'].includes(origin.hostname));
const headlines = {
  en: 'Advertising made accessible.',
  es: 'Publicidad al alcance de todos.',
  nl: 'Adverteren binnen handbereik.',
  ar: 'الإعلان في متناول الجميع.',
  pt: 'Publicidade ao alcance de todos.',
  fr: 'La publicité à la portée de tous.',
  de: 'Werbung für jedes Unternehmen.',
};
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const url = lang => new URL(mnPath(lang, 'landing') + '?source=language-check#main', origin).href;
  await page.goto(url('en'));
  for (const lang of mnLangs) {
    await page.locator('.drive-language summary').click();
    await page.locator('.drive-language button').filter({ has: page.locator('b', { hasText: new RegExp('^' + lang + '$', 'i') }) }).click();
    await page.waitForURL(url(lang));
    const pageBody = page.locator('main');
    const heading = (await pageBody.getByRole('heading', { level: 1 }).innerText()).replace(/\s+/g, ' ').trim();
    assert.equal(heading, headlines[lang]);
    await page.waitForFunction(locale => document.documentElement.lang === locale, lang);
    assert.equal(await page.locator('html').getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
    assert.deepEqual((await page.locator('link[hreflang]').evaluateAll(links => links.map(l => l.hreflang))).sort(), [...mnLangs, 'x-default'].sort());
    assert.match(await page.title(), /SaaSolution Media/);
    const category = page.locator('form select[name=category]');
    assert.deepEqual(await category.locator('option').evaluateAll(options => options.map(o => o.value)), ['advertising', 'partnership', 'general']);
    if (lang !== 'en') assert.ok(!(await category.innerText()).includes('Advertising enquiry'), lang + ' form language');
    for (const [anchor, expected] of [['#contact-partnership', 'partnership'], ['#contact-advertising', 'advertising'], ['#contact', 'general']]) {
      await pageBody.locator('a[href="' + anchor + '"]').first().click();
      await page.waitForFunction(hash => location.hash === hash, anchor);
      assert.equal(await category.inputValue(), expected);
    }
    await page.goto(url(lang));
    console.log(lang, heading);
  }
} finally { await browser.close(); }
