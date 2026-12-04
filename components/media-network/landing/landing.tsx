import { localized } from '@/lib/media-network/localize';
import Link from 'next/link';
import { channels } from '@/lib/media-network/catalog';
import { t } from '@/lib/media-network/content';
import { home } from '@/lib/media-network/home-content';
import { bookingsOpen } from '@/lib/media-network/marketplace';
import { mnPath, type Lang } from '@/lib/media-network/routes';
import type { AvailabilityStatus, ChannelKey } from '@/lib/media-network/types';
import { DataRequestForm } from '../small-forms';
import { HeroNetwork } from './hero-network';
import { Reveal } from './reveal';
import { ScrollStage } from './scroll-stage';
import { StatusBoard } from './status-board';

export function LandingPage({ lang, statuses }: { lang: Lang; statuses: Record<ChannelKey, AvailabilityStatus> }) {
  const H = home;
  const demoBookings = bookingsOpen();
  const ticker = [...channels, ...channels].map((c, i) => <span key={i}>{t(c.name, lang).replace(/ \(.*\)$/, '')}</span>);
  return (
    <div className="mn-home">
      <span className="mn-progress-bar" aria-hidden="true" />

      {/* ---------- hero ---------- */}
      <section className="mn-h-hero" aria-labelledby="hero-h">
        <div className="mn-h-wrap mn-h-hero-grid">
          <div className="mn-h-hero-copy">
            <p className="mn-kicker mn-rise" style={{ ['--d' as string]: '0ms' }}><span className="mn-pulse" />{localized(H.hero.eyebrow, lang)}</p>
            <h1 id="hero-h" className="mn-mega">
              {H.hero.lines.map((line, i) => <span key={i}><span className="mn-line"><span className="mn-rise" style={{ ['--d' as string]: `${120 + i * 140}ms` }}>{i === 2 ? <em>{localized(line, lang)}</em> : localized(line, lang)}</span></span>{' '}</span>)}
            </h1>
            <p className="mn-h-lead mn-rise" style={{ ['--d' as string]: '620ms' }}>{demoBookings ? localized(H.demo.hero, lang) : localized(H.hero.lead, lang)}</p>
            <div className="mn-h-cta mn-rise" style={{ ['--d' as string]: '760ms' }}>
              <Link className="mn-cta" href={mnPath(lang, 'advertise')}><span>{localized(H.hero.advertise, lang)}</span><i aria-hidden="true">→</i></Link>
              <Link className="mn-cta mn-cta-ghost" href={mnPath(lang, 'partners')}><span>{localized(H.hero.partner, lang)}</span><i aria-hidden="true">→</i></Link>
            </div>
            <a className="mn-scroll-cue mn-rise" style={{ ['--d' as string]: '900ms' }} href="#channels"><span aria-hidden="true" />{localized(H.hero.scroll, lang)}</a>
          </div>
          <div className="mn-rise mn-h-hero-map" style={{ ['--d' as string]: '300ms' }}><HeroNetwork lang={lang} statuses={statuses} /></div>
        </div>
        <div className="mn-ticker" aria-hidden="true"><div>{ticker}</div></div>
      </section>

      <ScrollStage lang={lang} />
      <StatusBoard lang={lang} statuses={statuses} />

      {/* ---------- principles (paper) ---------- */}
      <section className="mn-h-section mn-paper" aria-labelledby="pr-h">
        <div className="mn-h-wrap">
          <Reveal as="header" className="mn-h-head">
            <p className="mn-kicker">{localized(H.principles.eyebrow, lang)}</p>
            <h2 id="pr-h" className="mn-display">{localized(H.principles.title, lang)}</h2>
          </Reveal>
          <ol className="mn-principles">
            {H.principles.items.map((p, i) => (
              <Reveal as="li" key={i} className="mn-principle" delay={i * 60}>
                <span className="mn-pr-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{localized(p.title, lang)}</h3>
                <p>{localized(p.text, lang)}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Ceuta ---------- */}
      <section className="mn-h-section mn-ceuta" aria-labelledby="ce-h">
        <div className="mn-h-wrap mn-ceuta-grid">
          <Reveal className="mn-ceuta-copy">
            <p className="mn-kicker">{localized(H.ceuta.eyebrow, lang)}</p>
            <h2 id="ce-h" className="mn-display">{localized(H.ceuta.title, lang)}</h2>
            <p className="mn-h-lead">{localized(H.ceuta.text, lang)}</p>
            <ul className="mn-chips">{H.ceuta.chips.map((c, i) => <li key={i}>{localized(c, lang)}</li>)}</ul>
          </Reveal>
          <Reveal className="mn-radar" delay={120}>
            <div aria-hidden="true"><span className="ping p1" /><span className="ping p2" /><span className="ping p3" /><i className="core" /><i className="dot d1" /><i className="dot d2" /><i className="dot d3" /><i className="dot d4" /></div>
            <p className="mn-coords" lang="en">{H.ceuta.coords}</p>
          </Reveal>
        </div>
      </section>

      {/* ---------- doors ---------- */}
      <section className="mn-h-section mn-doors" aria-labelledby="doors-h">
        <div className="mn-h-wrap">
          <Reveal as="header" className="mn-h-head"><h2 id="doors-h" className="mn-mega mn-doors-title">{localized(H.doors.title, lang)}</h2></Reveal>
          <div className="mn-door-grid">
            {([['advertiser', 'advertise', 'adv'], ['partner', 'partners', 'par']] as const).map(([k, page, cls], i) => (
              <Reveal key={k} delay={i * 100}>
                <Link href={mnPath(lang, page)} className={`mn-door ${cls}`}>
                  <small>{localized(H.doors[k].kicker, lang)}</small>
                  <strong>{localized(H.doors[k].title, lang)}</strong>
                  <span>{k === 'advertiser' && demoBookings ? localized(H.demo.advertiser, lang) : localized(H.doors[k].text, lang)}</span>
                  <b className="mn-door-cta">{localized(H.doors[k].cta, lang)} <i aria-hidden="true">→</i></b>
                </Link>
              </Reveal>
            ))}
          </div>
          <p className="mn-doors-portal"><Link href={mnPath(lang, 'portal')}>{localized(H.doors.portal, lang)} →</Link></p>
        </div>
      </section>

      <section className="mn-h-section mn-rights" aria-labelledby="dsr-h">
        <div className="mn-h-wrap">
          <h2 id="dsr-h" className="mn-small-title">{localized(H.rights.title, lang)}</h2>
          <p className="mn-h-lead">{localized(H.rights.text, lang)}</p>
          <DataRequestForm lang={lang} />
        </div>
      </section>
    </div>
  );
}
