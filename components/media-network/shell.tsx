import type { ReactNode } from 'react';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import Link from 'next/link';
import { DriveLanguageSwitcher } from '@/app/i18n/language-provider';
import { brand, c, t } from '@/lib/media-network/content';
import { mnPath, mnUrl, MN_BASE_URL, type Lang, type MnPageKey } from '@/lib/media-network/routes';
import type { L } from '@/lib/media-network/types';

// Self-hosted by Next at build time (no request to Google from visitors' browsers).
const sans = Geist({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });
const display = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });

export type Crumb = { label: L; page: MnPageKey };

const jsonLd = (data: unknown) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;

export function MediaShell({ lang, page, crumbs, children, structured }: { lang: Lang; page: MnPageKey; crumbs: Crumb[]; children: ReactNode; structured?: unknown[] }) {
  const breadcrumbLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t(c.nav.home, lang), item: `${MN_BASE_URL}/` },
      { '@type': 'ListItem', position: 2, name: t(c.nav.network, lang), item: mnUrl(lang, 'landing') },
      ...crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 3, name: t(cr.label, lang), item: mnUrl(lang, cr.page) })),
    ],
  };
  return (
    <div className={`mn ${sans.variable} ${mono.variable} ${display.variable}`} lang={lang} data-i18n-skip>
      <a className="mn-skip" href="#main">{t(c.nav.skip, lang)}</a>
      <header className="mn-header">
        <Link href="/" className="mn-brand" aria-label="SaaSolutions SL">SaaSolutions <sup>SL</sup></Link>
        <Link href={mnPath(lang, 'landing')} className="mn-product">{brand.name}</Link>
        <nav aria-label={t(c.nav.main, lang)} className="mn-nav">
          <Link href={mnPath(lang, 'advertise')} aria-current={page === 'advertise' ? 'page' : undefined}>{t(c.nav.advertise, lang)}</Link>
          <Link href={mnPath(lang, 'partners')} aria-current={page === 'partners' ? 'page' : undefined}>{t(c.nav.partners, lang)}</Link>
          <Link href={`${mnPath(lang, 'landing')}#channels`}>{t(c.nav.channels, lang)}</Link>
          <Link href={mnPath(lang, 'portal')} aria-current={page === 'portal' ? 'page' : undefined}>{t(c.nav.portal, lang)}</Link>
        </nav>
        <div className="mn-header-actions">
          <span className="mn-lang" data-i18n-skip>
            {(['en', 'es'] as Lang[]).map((l) => l === lang
              ? <span key={l} aria-current="true">{l.toUpperCase()}</span>
              : <a key={l} href={mnPath(l, page)} hrefLang={l} lang={l} aria-label={l === 'es' ? 'Español' : 'English'}>{l.toUpperCase()}</a>)}
          </span>
          <DriveLanguageSwitcher compact />
        </div>
      </header>

      <nav aria-label={t(c.nav.crumbs, lang)} className="mn-crumbs">
        <ol>
          <li><Link href="/">{t(c.nav.home, lang)}</Link></li>
          <li>{crumbs.length ? <Link href={mnPath(lang, 'landing')}>{t(c.nav.network, lang)}</Link> : <span aria-current="page">{t(c.nav.network, lang)}</span>}</li>
          {crumbs.map((cr, i) => <li key={cr.page}>{i < crumbs.length - 1 ? <Link href={mnPath(lang, cr.page)}>{t(cr.label, lang)}</Link> : <span aria-current="page">{t(cr.label, lang)}</span>}</li>)}
        </ol>
      </nav>

      <main id="main" tabIndex={-1}>{children}</main>

      <footer className="mn-footer">
        <p>{t(c.footer.note, lang)}</p>
        <div className="mn-footer-row">
          <span>© 2026 {brand.operator} · Ceuta, Spain</span>
          <span className="mn-footer-links">
            <Link href="/privacy">{t(c.footer.privacy, lang)}</Link>
            <Link href="/legal">{t(c.footer.legal, lang)}</Link>
            <Link href="/cookies">{t(c.footer.cookies, lang)}</Link>
            <a href={`mailto:${brand.email}?subject=${encodeURIComponent('Data rights request — Media Network')}`}>{t(c.footer.dataRequest, lang)}</a>
            <a href={`mailto:${brand.email}`}>{brand.email}</a>
          </span>
        </div>
      </footer>

      {jsonLd(breadcrumbLd)}
      {structured?.map((n, i) => <span key={i}>{jsonLd(n)}</span>)}
    </div>
  );
}
