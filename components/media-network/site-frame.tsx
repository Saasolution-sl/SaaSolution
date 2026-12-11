import type { ReactNode } from 'react';
import Link from 'next/link';
import { Geist, Instrument_Serif } from 'next/font/google';
import { CompanyHeader } from '@/components/site/company-header';
import { publicCopy } from '@/lib/media-network/public-copy';
import { mnPath, type Lang } from '@/lib/media-network/routes';
import './public-home.css';

const sans = Geist({ subsets: ['latin'], variable: '--media-sans', display: 'swap' });
const display = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--media-display', display: 'swap' });
const brand = 'SaaSolution Media';

function Wordmark({ href }: { href: string }) {
  return <a className="sm-wordmark" href={href} aria-label={brand}>
    <span className="sm-mark" aria-hidden="true"><i /><i /><i /></span>
    <span>SaaSolution <b>Media</b></span>
  </a>;
}

export function MediaSiteFrame({ lang, portal = false, children }: { lang: Lang; portal?: boolean; children: ReactNode }) {
  const copy = publicCopy[lang];
  const home = mnPath(lang, 'landing');
  const sectionBase = portal ? home : '';
  return <div className={`sm-site ${portal ? 'sm-portal-page' : ''} ${sans.variable} ${display.variable}`} lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-i18n-skip>
    <a className="sm-skip" href="#main">{copy.skip}</a>
    <CompanyHeader lang={lang} media />
    <div className="sm-header sm-wrap">
      <Wordmark href={home} />
      <nav aria-label={copy.navigation}>
        <a href={`${sectionBase}#businesses`}>{copy.businessTitle}</a>
        <a href={`${sectionBase}#partners`}>{copy.partnersTitle}</a>
        <a href={`${sectionBase}#contact`}>{copy.contactTitle}</a>
      </nav>
      <Link className="sm-header-login" href={mnPath(lang, 'portal')} prefetch={false}>{copy.signIn}</Link>
    </div>
    <main id="main" tabIndex={-1}>
      {children}
    </main>
    <footer className="sm-wrap sm-footer">
      <Wordmark href={home} /><span>© SaaSolution SL</span>
      {!portal && <Link href={mnPath(lang, 'portal')} prefetch={false}>{copy.signIn}</Link>}
      <Link href="/privacy" prefetch={false}>{copy.privacy}</Link><Link href="/legal" prefetch={false}>{copy.legal}</Link>
    </footer>
  </div>;
}
