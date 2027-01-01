'use client';
/* eslint-disable @next/next/no-img-element -- the film moves these pre-sized layers itself and needs them decoded up front */

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import { DriveLanguageSwitcher, useSiteLocale } from '../../app/i18n/language-provider';
import { copy } from './copy';
import { devcore } from './devcore';
import { DevCoreSection } from './devcore-section';
import { runFilm } from './film';
import { changeDates, formatDate, progress, updatedOn } from './progress';

const at = (file: string) => `/osolution/${file}`;
/** Where the wearer sits, and which place each chapter happens in. */
const places = ['plane', 'train', 'car', 'bus'];
const placeOf = [0, 0, 1, 1, 2, 2, 3];
const windows = [
  { file: 'win-home.webp', width: 2063, height: 1209, side: 'centre' },
  { file: 'win-ai.webp', width: 1590, height: 930, side: 'right' },
  { file: 'win-ide.webp', width: 1350, height: 930, side: 'left' },
  { file: 'win-terminal.webp', width: 1350, height: 930, side: 'right' },
  { file: 'win-forgejo.webp', width: 1350, height: 930, side: 'left' },
  { file: 'win-approval.webp', width: 840, height: 714, side: 'right', small: true },
];

export function OSolutionPage() {
  const { locale } = useSiteLocale();
  const t = copy[locale];
  const now = progress[locale];
  const dir = locale === 'ar' ? 'rtl' : undefined; // the film keeps its layout, only the text turns
  const page = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!page.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const html = document.documentElement;
    html.classList.add('cine'); // also needed when arriving through a link inside the site
    const stop = runFilm(page.current);
    return () => { stop(); html.classList.remove('cine'); };
  }, []);

  useLayoutEffect(() => {
    // Next.js writes the English title again while the page loads, so keep the visitor's language in place.
    const apply = () => { if (document.title !== t.title) document.title = t.title; };
    const observer = new MutationObserver(apply);
    apply();
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.description);
    return () => observer.disconnect();
  }, [t]);

  return <main className="osd" ref={page} lang={locale} dir="ltr" data-i18n-skip>
    <section className="osd-film" aria-label="OSolution DevDesk">
      <div className="osd-stage">
        <div className="osd-world" aria-hidden="true">{places.map(place => <img src={at(`scene-${place}.webp`)} alt="" data-from={placeOf.indexOf(places.indexOf(place))} key={place} />)}</div>

        <div className="osd-chapters">
          {t.chapters.map(([start, end, text, alt], i) => {
            const win = windows[i];
            return <article className={win ? 'osd-ch' : 'osd-ch osd-wall'} data-side={win?.side ?? 'wall'} data-place={places[placeOf[i]]} data-small={win?.small} key={i}>
              {win ? <img className="osd-win" src={at(win.file)} width={win.width} height={win.height} alt={alt} />
                : <div className="osd-win" role="img" aria-label={alt}>{windows.slice(1, 5).map(w => <img src={at(w.file)} alt="" key={w.file} />)}</div>}
              <div className="osd-cap" dir={dir}><p className="osd-place">{t.places[placeOf[i]]}</p><h2>{start} <em>{end}</em></h2><p>{text}</p></div>
            </article>;
          })}
        </div>

        <div className="osd-scene" aria-hidden="true">
          <img className="osd-word" src={at('osolution-on-dark.svg')} alt="" />
          <div className="osd-rig">
            <img className="osd-open" src={at('bear-visor-open.webp')} alt="" />
            <img className="osd-glass" src={at('visor-glass.webp')} alt="" />
            <img className="osd-bear" src={at('bear.webp')} alt="" fetchPriority="high" />
            <img className="osd-headset" src={at('headset.webp')} alt="" />
            <img className="osd-paw" src={at('paw.webp')} alt="" />
          </div>
        </div>

        <header className="osd-bar">
          <Link className="osd-maker" href="/">SaaSolution <sup>SL</sup></Link>
          <img className="osd-product" src={at('osolution-devdesk-line-white.svg')} alt="OSolution DevDesk" />
          <nav aria-label={t.nav[0]}><a className="osd-nav-core" href="#devcore">DevCore</a><a href="#status">{t.nav[1]}</a><Link className="osd-contact" href="/#contact">{t.nav[2]}</Link><DriveLanguageSwitcher compact /></nav>
        </header>

        <div className="osd-intro"><h1 dir={dir}>{t.hero[0]} <em>{t.hero[1]}</em></h1><p dir={dir}>{t.hero[2]}</p><a className="osd-new" href="#devcore" dir={dir}>{devcore[locale].label}</a></div>
        <div className="osd-puton" dir={dir}><h2>{t.putOn[0]} <em>{t.putOn[1]}</em></h2></div>
      </div>
    </section>

    <DevCoreSection locale={locale} dir={dir} />

    <section className="osd-status" id="status" dir={dir}>
      <h2>{t.status[0]} <em>{t.status[1]}</em></h2>
      <div className="osd-status-text">
        <p className="osd-lead">{t.status[2]}</p><p>{t.status[3]}</p><p>{t.status[4]}</p>
        <Link className="osd-button" href="/#contact">{t.status[5]}</Link>
      </div>
    </section>

    <section className="osd-progress" aria-labelledby="osd-features" dir={dir}>
      <div className="osd-progress-head">
        <h2 id="osd-features">{now.title[0]} <em>{now.title[1]}</em></h2>
        <p>{now.updated} <time dateTime={updatedOn}>{formatDate(updatedOn, locale)}</time></p>
      </div>
      {now.groups.map(([title, text, items]) => <div className="osd-group" key={title}>
        <div><h3>{title}</h3><p>{text}</p></div>
        <dl>{items.map(([name, what]) => <div key={name}><dt>{name}</dt><dd>{what}</dd></div>)}</dl>
      </div>)}
    </section>

    <section className="osd-progress osd-changes" aria-labelledby="osd-changes" dir={dir}>
      <div className="osd-progress-head">
        <h2 id="osd-changes">{now.changesTitle[0]} <em>{now.changesTitle[1]}</em></h2>
        <p>{now.changesText}</p>
      </div>
      {now.changes.map((lines, i) => <div className="osd-group" key={changeDates[i]}>
        <h3><time dateTime={changeDates[i]}>{formatDate(changeDates[i], locale)}</time></h3>
        <ul>{lines.map(line => <li key={line}>{line}</li>)}</ul>
      </div>)}
      <p className="osd-note">{t.note}</p>
    </section>
  </main>;
}
