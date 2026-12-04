import { localized } from '@/lib/media-network/localize';
import Link from 'next/link';
import { channels } from '@/lib/media-network/catalog';
import { t } from '@/lib/media-network/content';
import { home } from '@/lib/media-network/home-content';
import { mnPath, type Lang } from '@/lib/media-network/routes';
import { channelAction, statusLabels, type AvailabilityStatus, type ChannelKey } from '@/lib/media-network/types';

/** A departures-board of every channel and its real status — the page's honesty made into a design feature. */
export function StatusBoard({ lang, statuses }: { lang: Lang; statuses: Record<ChannelKey, AvailabilityStatus> }) {
  const B = home.board;
  const sorted = [...channels].sort((a, b) => a.phase - b.phase);
  return (
    <section className="mn-h-section mn-board-section" id="channels" aria-labelledby="board-h">
      <div className="mn-h-wrap">
        <header className="mn-h-head">
          <p className="mn-kicker">{localized(B.eyebrow, lang)}</p>
          <h2 id="board-h" className="mn-display">{localized(B.title, lang)}</h2>
          <p className="mn-h-lead">{localized(B.lead, lang)}</p>
        </header>
        <div className="mn-board" role="table" aria-label={localized(B.title, lang)}>
          <div className="mn-board-row mn-board-head" role="row">
            <span role="columnheader">{localized(B.cols.channel, lang)}</span><span role="columnheader">{localized(B.cols.phase, lang)}</span>
            <span role="columnheader">{localized(B.cols.status, lang)}</span><span role="columnheader">{localized(B.cols.action, lang)}</span>
          </div>
          {sorted.map((ch, i) => {
            const st = statuses[ch.key];
            const act = channelAction(st);
            return (
              <Link key={ch.key} href={mnPath(lang, ch.key)} className="mn-board-row" role="row" style={{ ['--i' as string]: i }}>
                <span role="cell" className="mn-board-name">{t(ch.name, lang)}</span>
                <span role="cell" className="mn-board-phase">{String(ch.phase).padStart(2, '0')}</span>
                <span role="cell"><em className={`mn-badge mn-badge-${st}`}><i className="mn-dot" aria-hidden="true" />{t(statusLabels[st], lang)}</em></span>
                <span role="cell" className="mn-board-act">{t(B.actions[act], lang)} <b aria-hidden="true">→</b></span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
