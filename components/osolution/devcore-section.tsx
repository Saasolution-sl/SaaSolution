'use client';
/* eslint-disable @next/next/no-img-element -- pictures are pre-sized WebP files, like the rest of this page */

import { useRef, useState } from 'react';
import type { Locale } from '../../app/i18n/language-provider';
import { devcore, headsets, modeIds, models } from './devcore';

const at = (file: string) => `/osolution/devcore/${file}`;
const launchNews = 'mailto:hello@saasolution.es?subject=DevCore%20launch%20news';
const subtitles: [Locale, string][] = [['en', 'English'], ['es', 'Español'], ['nl', 'Nederlands'], ['de', 'Deutsch'], ['fr', 'Français'], ['pt', 'Português'], ['ar', 'العربية']];

function Film({ locale }: { locale: Locale }) {
  const t = devcore[locale];
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  return <div className="osd-player" dir="ltr">
    {/* The key loads the player again when the visitor changes language, so the right subtitles are on. */}
    <video ref={video} key={locale} controls playsInline preload="none" width={1920} height={1080} poster={at('film-poster.webp')} aria-label={t.film.name} onPlay={() => setStarted(true)}>
      <source src={at('devcore-film-720p.mp4')} type="video/mp4" media="(max-width: 760px)" />
      <source src={at('devcore-film-1080p.mp4')} type="video/mp4" />
      {subtitles.map(([code, name]) => <track key={code} kind="subtitles" src={at(`film.${code}.vtt`)} srcLang={code} label={name} default={code === locale} />)}
    </video>
    {!started && <button type="button" onClick={() => { void video.current?.play(); video.current?.focus(); }}><span aria-hidden="true" />{t.watch}</button>}
  </div>;
}

const Box = ({ x, y, label }: { x: number; y: number; label: string }) => <g transform={`translate(${x} ${y})`}>
  <rect x="-62" y="-26" width="124" height="52" rx="12" className="body" /><rect x="-46" y="4" width="12" height="7" rx="2" className="lit" /><rect x="-4" y="2" width="50" height="11" rx="3" className="slot" />
  <text y="62">{label}</text>
</g>;
const Visor = ({ x, y, label }: { x: number; y: number; label: string }) => <g transform={`translate(${x} ${y})`}>
  <path d="M-56-30h112q14 0 14 14v24q0 24-24 24-18 0-28-12-8-8-18-8t-18 8q-10 12-28 12-24 0-24-24v-24q0-14 14-14Z" className="shell" /><path d="M-46-20h92q8 0 8 8v16q0 16-16 16-12 0-20-9-8-7-18-7t-18 7q-8 9-20 9-16 0-16-16v-16q0-8 8-8Z" className="glass" />
  <text y="62">{label}</text>
</g>;

/** What the chosen connection looks like. The text next to it says the same, so screen readers skip it. */
function Diagram({ mode, t }: { mode: number; t: (typeof devcore)['en'] }) {
  const id = modeIds[mode];
  const line = { direct: 'M172 190H468', usb: 'M172 190C250 190 230 286 320 286S390 190 468 190', network: 'M172 190C230 190 220 112 284 112M356 112C420 112 410 190 468 190', remote: 'M172 190H286M354 190H468' }[id];
  return <svg className="osd-diagram" data-mode={id} viewBox="0 0 640 380" aria-hidden="true" key={id}>
    {id === 'remote' && <><rect x="14" y="76" width="226" height="236" rx="22" className="place" /><rect x="400" y="76" width="226" height="236" rx="22" className="place" /><text x="127" y="112" className="small">{t.modes.home}</text><text x="513" y="112" className="small">{t.modes.away}</text></>}
    <path d={line} className="line" /><path d={line} className="flow" /><path d={line} className="flow back" />
    {id === 'network' && <g transform="translate(320 112)"><path d="M-24-8V-44M24-8V-44" className="line" /><rect x="-36" y="-10" width="72" height="24" rx="7" className="body" /><circle cx="-20" cy="2" r="3" className="lit" /><text y="48" className="small">{t.modes.router}</text></g>}
    {id === 'remote' && <g transform="translate(320 190)"><path d="M-12-6V-16a12 12 0 0 1 24 0V-6" className="line" /><rect x="-20" y="-6" width="40" height="30" rx="7" className="lit" /></g>}
    <Box x={110} y={190} label="DevCore" /><Visor x={530} y={190} label={t.modes.headset} />
  </svg>;
}

export function DevCoreSection({ locale, dir }: { locale: Locale; dir?: 'rtl' }) {
  const t = devcore[locale];
  const { rows } = t.specs;
  const [mode, setMode] = useState(0);
  const same: [string, string][] = [
    [rows.wifi, t.specs.yes], [rows.antennas, '2'], [rows.mimo, t.specs.yes], [rows.bands, t.specs.bandList],
    [rows.bluetooth, t.specs.newer], [rows.usb, t.specs.target], [rows.direct, t.specs.target],
  ];

  return <section className="osd-core" id="devcore" aria-labelledby="devcore-title" dir={dir}>
    <div className="osd-core-hero">
      <div>
        <p className="osd-core-label">{t.label}</p>
        <h2 id="devcore-title">{t.title[0]} <em>{t.title[1]}</em></h2>
        {t.intro.map(text => <p key={text}>{text}</p>)}
        <p className="osd-core-campaign">{t.campaign}</p>
        <a className="osd-button" href={launchNews}>{t.cta}</a>
      </div>
      <img src={at('devcore-set.webp')} width={1200} height={1340} alt={t.heroAlt} loading="lazy" />
    </div>

    <div className="osd-core-film" id="devcore-film">
      <div className="osd-core-head"><h3>{t.film.title[0]} <em>{t.film.title[1]}</em></h3><p>{t.film.text}</p></div>
      <Film locale={locale} />
    </div>

    <div className="osd-core-modes">
      <div className="osd-core-head"><h3 id="devcore-modes">{t.modes.title[0]} <em>{t.modes.title[1]}</em></h3><p>{t.modes.text}</p></div>
      <div className="osd-core-connect">
        <div role="radiogroup" aria-labelledby="devcore-modes">
          {t.modes.list.map(([name, text], i) => <label key={modeIds[i]}>
            <input type="radio" name="devcore-mode" checked={mode === i} onChange={() => setMode(i)} />
            <span><strong>{name}</strong>{text}</span>
          </label>)}
        </div>
        <Diagram mode={mode} t={t} />
      </div>
    </div>

    <div className="osd-core-paper">
      <div className="osd-core-split">
        <div className="osd-core-head"><h3>{t.split.title[0]} <em>{t.split.title[1]}</em></h3><p>{t.split.text}</p></div>
        <dl>{t.split.parts.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
        <p>{t.split.note}</p>
      </div>

      <div className="osd-core-specs">
        <div className="osd-core-head"><h3>{t.specs.title[0]} <em>{t.specs.title[1]}</em></h3><p>{t.specs.text}</p></div>
        <img src={at('devcore-models.webp')} width={1920} height={820} alt={t.specs.alt} loading="lazy" />
        <table>
          <caption>{t.specs.caption}</caption>
          <thead><tr><td />{models.map(m => <th scope="col" key={m.name}>{m.name}</th>)}</tr></thead>
          <tbody>
            {(['ram', 'ssd', 'size'] as const).map(key => <tr key={key}><th scope="row">{rows[key]}</th>{models.map(m => <td key={m.name}><bdi>{m[key]}</bdi></td>)}</tr>)}
            {same.map(([name, value]) => <tr key={name}><th scope="row">{name}</th><td colSpan={3}>{value}</td></tr>)}
          </tbody>
        </table>
        <div className="osd-group"><h4>{t.specs.extraTitle}</h4><ul>{t.specs.extra.map(line => <li key={line}>{line}</li>)}</ul></div>
      </div>

      <div className="osd-core-heads">
        <div className="osd-core-head"><h3>{t.heads.title[0]} <em>{t.heads.title[1]}</em></h3><p>{t.heads.text}</p></div>
        {t.heads.priority.map((stage, i) => <div className="osd-group" key={stage}>
          <h4>{stage}</h4><ul>{headsets.filter(([, p]) => p === i).map(([name]) => <li key={name}><bdi>{name}</bdi></li>)}</ul>
        </div>)}
      </div>

      <div className="osd-core-people">
        <div className="osd-core-head"><h3>{t.people.title[0]} <em>{t.people.title[1]}</em></h3><p>{t.people.text}</p></div>
        <div className="osd-core-places">{['hotel', 'coast', 'plane'].map((place, i) => <figure key={place}>
          <img src={at(`place-${place}.webp`)} width={960} height={720} alt="" loading="lazy" /><figcaption>{t.people.places[i]}</figcaption>
        </figure>)}</div>
        <dl>{t.people.list.map(([who, what]) => <div key={who}><dt>{who}</dt><dd>{what}</dd></div>)}</dl>
      </div>

      <p className="osd-note">{t.note}</p>
    </div>
  </section>;
}
