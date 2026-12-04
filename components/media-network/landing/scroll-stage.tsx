'use client';

import { localized } from '@/lib/media-network/localize';
import { useEffect, useRef, useState } from 'react';
import { home } from '@/lib/media-network/home-content';
import type { Lang } from '@/lib/media-network/routes';

/**
 * "One brief, every screen": as the visitor scrolls through four statements, ONE illustrative creative re-appears inside four
 * different surfaces (hotel TV, website banner, restaurant menu board) and finally in the three-number report. Everything is drawn
 * in CSS and labelled illustrative. Without JavaScript the first scene shows; with reduced motion the scenes change without animation.
 */
function Poster({ lang }: { lang: Lang }) {
  const P = home.stage.poster;
  return (
    <div className="mn-poster">
      <i className="mn-poster-sun" aria-hidden="true" />
      <div className="mn-poster-in">
        <span className="mn-poster-tag">{localized(P.tag, lang)}</span>
        <small>{localized(P.kicker, lang)}</small>
        <strong>{localized(P.title, lang)}</strong>
        <em>{localized(P.line, lang)}</em>
      </div>
    </div>
  );
}

export function ScrollStage({ lang }: { lang: Lang }) {
  const S = home.stage;
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section className="mn-h-section mn-stage-section" aria-labelledby="stage-h">
      <div className="mn-h-wrap">
        <header className="mn-h-head">
          <p className="mn-kicker">{localized(S.eyebrow, lang)}</p>
          <h2 id="stage-h" className="mn-display">{localized(S.title, lang)}</h2>
        </header>
        <div className="mn-stage-grid">
          <ol className="mn-stage-steps">
            {S.steps.map((s, i) => (
              <li key={i} data-i={i} ref={(el) => { refs.current[i] = el; }} className={active === i ? 'on' : ''}>
                <span className="mn-step-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{localized(s.title, lang)}</h3>
                <p>{localized(s.text, lang)}</p>
              </li>
            ))}
          </ol>
          <div className="mn-stage" aria-hidden="true">
            <div className="mn-stage-label"><span className="mn-pulse" />{localized(S.steps[active].device, lang)}</div>

            <div className="mn-scene scene-tv" data-on={active === 0}>
              <div className="tv"><div className="tv-screen"><Poster lang={lang} /></div></div>
              <div className="tv-stand" /><div className="room-line" />
            </div>

            <div className="mn-scene scene-web" data-on={active === 1}>
              <div className="browser">
                <div className="browser-bar"><i /><i /><i /><span /></div>
                <div className="browser-body">
                  <div className="lines"><b /><b /><b /><b /></div>
                  <div className="slot"><span className="slot-tag">{localized(S.poster.tag, lang)}</span><div className="slot-ad"><Poster lang={lang} /></div></div>
                  <div className="lines"><b /><b /><b /></div>
                </div>
              </div>
            </div>

            <div className="mn-scene scene-menu" data-on={active === 2}>
              <div className="board"><div className="board-screen"><Poster lang={lang} /></div></div>
              <div className="table t1" /><div className="table t2" />
            </div>

            <div className="mn-scene scene-report" data-on={active === 3}>
              <div className="report">
                <p className="report-sample">{localized(S.report.sample, lang)}</p>
                <div className="report-col est"><span>{localized(S.report.estimated, lang)}</span><strong>≈ 1,400</strong><small>{localized(S.report.planning, lang)}</small><i style={{ ['--w' as string]: '72%' }} /></div>
                <div className="report-col mea"><span>{localized(S.report.measured, lang)}</span><strong>612</strong><small>{localized(S.report.web, lang)}</small><i style={{ ['--w' as string]: '38%' }} /></div>
                <div className="report-col ver"><span>{localized(S.report.verified, lang)}</span><strong>1,980</strong><small>{localized(S.report.device, lang)}</small><i style={{ ['--w' as string]: '88%' }} /></div>
              </div>
            </div>
          </div>
        </div>
        <p className="mn-fineprint">{localized(S.illustrative, lang)}</p>
      </div>
    </section>
  );
}
