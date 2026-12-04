import { localized, copyFor } from '@/lib/media-network/localize';
import Link from 'next/link';
import { channels } from '@/lib/media-network/catalog';
import { home, } from '@/lib/media-network/home-content';
import { t } from '@/lib/media-network/content';
import { mnPath, type Lang } from '@/lib/media-network/routes';
import { statusLabels, type AvailabilityStatus, type ChannelKey } from '@/lib/media-network/types';

/**
 * The hero "network map". Rings are rollout phases (inner = nearest to launch). Each point is a real channel, drawn from its
 * REAL status: solid and glowing = open now, amber pulse = coming soon, hollow and dotted = planned. Pure CSS animation, no client JS.
 */
const rings = [
  { rx: 22, ry: 26, members: [['websites', -150], ['hotel-tv', -30], ['restaurants', 90]] },
  { rx: 35, ry: 36, members: [['shopping-malls', -95], ['media-columns', 25], ['led-boards', 145]] },
  { rx: 46, ry: 44, members: [['bus-stops', 170], ['terminals', 350]] },
] as const satisfies readonly { rx: number; ry: number; members: readonly (readonly [ChannelKey, number])[] }[];

/** Short map labels (the full names live on each channel page and in the status board). */
const short: Record<ChannelKey, { en: string; es: string }> = {
  websites: { en: 'Websites', es: 'Sitios web' }, 'hotel-tv': { en: 'Hotel TV', es: 'TV de hotel' }, restaurants: { en: 'Restaurants', es: 'Restaurantes' },
  'shopping-malls': { en: 'Malls', es: 'Centros comerciales' }, 'media-columns': { en: 'Media columns', es: 'Columnas' }, 'led-boards': { en: 'LED boards', es: 'Pantallas LED' },
  'bus-stops': { en: 'Bus stops', es: 'Paradas' }, terminals: { en: 'Terminals', es: 'Terminales' },
};

const stateOf = (s: AvailabilityStatus) => (s === 'available' || s === 'pilot' ? 'open' : s === 'coming_soon' ? 'soon' : s === 'planned' ? 'planned' : 'paused');

export function HeroNetwork({ lang, statuses }: { lang: Lang; statuses: Record<ChannelKey, AvailabilityStatus> }) {
  const pts = rings.flatMap((ring, ri) => ring.members.map(([key, deg]) => {
    const a = (deg * Math.PI) / 180;
    return { key, ri, x: 50 + ring.rx * Math.cos(a), y: 50 + ring.ry * Math.sin(a) };
  }));
  const L = home.hero;
  return (
    <div className="mn-net" role="group" aria-label={t(L.mapLabel, lang)}>
      <div className="mn-net-sweep" aria-hidden="true" />
      <svg className="mn-net-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {rings.map((r, i) => <ellipse key={i} cx="50" cy="50" rx={r.rx} ry={r.ry} className={`mn-net-ring r${i}`} vectorEffect="non-scaling-stroke" />)}
        {pts.map((p) => <line key={p.key} x1="50" y1="50" x2={p.x} y2={p.y} className={`mn-net-link is-${stateOf(statuses[p.key])}`} vectorEffect="non-scaling-stroke" />)}
      </svg>
      <div className="mn-net-hub" aria-hidden="true"><span>{t(L.hub, lang)}</span></div>
      {pts.map((p) => {
        const ch = channels.find((c) => c.key === p.key)!;
        const st = statuses[p.key];
        return (
          <Link key={p.key} href={mnPath(lang, p.key)} className={`mn-net-pt is-${stateOf(st)} ${p.x > 50 ? 'to-left' : 'to-right'}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}
            aria-label={`${t(ch.name, lang)} — ${t(statusLabels[st], lang)}`}>
            <i className="mn-net-dot" aria-hidden="true" />
            <span className="mn-net-name" aria-hidden="true">{localized(short[p.key], lang)}</span>
            <span className="mn-net-card" aria-hidden="true">
              <b>{t(ch.name, lang)}</b>
              <em>{t(statusLabels[st], lang)} · {copyFor(lang, 'Phase', 'Fase')} {ch.phase}</em>
              <u>{t(L.open, lang)} →</u>
            </span>
          </Link>
        );
      })}
      <ul className="mn-net-legend" aria-hidden="true">
        <li className="is-open">{t(L.legend.open, lang)}</li><li className="is-soon">{t(L.legend.soon, lang)}</li>
        <li className="is-planned">{t(L.legend.planned, lang)}</li><li className="is-paused">{t(L.legend.paused, lang)}</li>
        <li className="is-rings">{t(L.rings, lang)}</li>
      </ul>
    </div>
  );
}
