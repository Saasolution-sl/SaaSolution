import Link from 'next/link';
import { channelByKey, industryLabels } from '@/lib/media-network/catalog';
import { brand, c, t } from '@/lib/media-network/content';
import { allChannelStatuses, channelDirectory } from '@/lib/media-network/inventory';
import { mnWorkspacePath, type Lang } from '@/lib/media-network/routes';
import { read } from '@/lib/media-network/store';
import { channelAction, partnerIndustries, statusLabels, type AvailabilityStatus, type ChannelKey } from '@/lib/media-network/types';
import { ChannelVisual } from './visuals';
import { PrivateTool } from './private-tool';
import { channelKeys } from '@/lib/media-network/types';

/** Live channel availability (60 s cache, refreshed immediately when an administrator changes a channel). */
export const getStatuses = () => read((tx) => allChannelStatuses(tx));

export function StatusBadge({ status, lang }: { status: AvailabilityStatus; lang: Lang }) {
  return <span className={`mn-badge mn-badge-${status}`}><span aria-hidden="true" className="mn-dot" />{t(statusLabels[status], lang)}</span>;
}

export async function Advertise({ lang, email }: { lang: Lang; email?: string }) {
  const {statuses,choices}=await read(tx=>({statuses:allChannelStatuses(tx),choices:channelDirectory(tx)}));
  return (
    <>
      <section className="mn-hero mn-hero-compact">
        <h1>{t(c.advertise.h1, lang)}</h1>
        <p className="mn-lead">{t(c.advertise.lead, lang)}</p>
      </section>
      <PrivateTool tool="advertise" inputs={{lang, statuses, choices, email}} error={t({en:'Please sign in again.', es:'Vuelva a iniciar sesión.'},lang)} />
      <nav className="mn-actions" aria-label={t(c.nav.channels,lang)}>{channelKeys.map(key => <Link key={key} href={mnWorkspacePath(lang,key)}>{t(channelByKey(key)!.name,lang)}</Link>)}</nav>
    </>
  );
}

export function Partners({ lang, email }: { lang: Lang; email?: string }) {
  return (
    <>
      <section className="mn-hero mn-hero-compact">
        <h1>{t(c.partners.h1, lang)}</h1>
        <p className="mn-lead">{t(c.partners.lead, lang)}</p>
        <p className="mn-note">{t(c.partners.hotelNote, lang)}</p>
      </section>
      <section className="mn-section mn-demo">
        <h2>{t(c.partners.demoTitle, lang)}</h2>
        <p>{t(c.partners.demoText, lang)}</p>
        <a className="mn-btn mn-btn-ghost" href={brand.scheduling} target="_blank" rel="noopener noreferrer">{t(c.partners.demoCta, lang)} <span aria-hidden="true">↗</span></a>
      </section>
      <PrivateTool tool="partners" inputs={{lang, email, industries:partnerIndustries.map(k => ({key:k,label:t(industryLabels[k],lang)}))}} error={t({en:'Please sign in again.',es:'Vuelva a iniciar sesión.'},lang)} />
    </>
  );
}

export async function ChannelPage({ lang, channel }: { lang: Lang; channel: ChannelKey }) {
  const ch = channelByKey(channel)!;
  const statuses = await getStatuses();
  const status = statuses[channel];
  const action = channelAction(status);
  const spec = ch.spec;
  const sizes = spec.sizes.map(([w, h]) => `${w}×${h}`).join(' · ');
  return (
    <>
      <section className="mn-hero mn-hero-compact mn-channel-hero">
        <div>
          <p className="mn-eyebrow">{t(c.channel.phase, lang)} {ch.phase} · <StatusBadge status={status} lang={lang} /></p>
          <h1>{t(ch.name, lang)}</h1>
          <p className="mn-lead">{t(ch.description, lang)}</p>
          <div className="mn-actions">
            {action === 'campaign' && <Link className="mn-btn" href={`${mnWorkspacePath(lang, 'advertise')}?channel=${channel}`}>{t(c.channel.advertise, lang)} →</Link>}
            {action === 'quotation' && <Link className="mn-btn" href={`${mnWorkspacePath(lang, 'advertise')}?channel=${channel}`}>{t(c.channel.quote, lang)} →</Link>}
            <Link className="mn-btn mn-btn-ghost" href={`${mnWorkspacePath(lang, 'partners')}?industry=${ch.partnerIndustry}`}>{t(c.channel.partner, lang)}</Link>
          </div>
        </div>
        <figure>
          <ChannelVisual channel={channel} label={`${t(ch.name, lang)} — ${t(c.channel.conceptual, lang)}`} />
          <figcaption className="mn-caption">{t(c.channel.conceptual, lang)}</figcaption>
        </figure>
      </section>

      {ch.permissionNote && <aside className="mn-callout" role="note"><strong>{t(c.channel.permissions, lang)}.</strong> {t(ch.permissionNote, lang)}</aside>}

      <section className="mn-section mn-two">
        <div>
          <h2>{t(c.channel.how, lang)}</h2>
          <ol className="mn-list mn-numbered">{ch.how.map((h) => <li key={h.en}>{t(h, lang)}</li>)}</ol>
          <p><strong>{t(c.channel.suits, lang)}:</strong> {t(ch.suits, lang)}</p>
        </div>
        <div>
          <h2>{t(c.channel.specs, lang)}</h2>
          <dl className="mn-dl">
            <div><dt>{t(c.channel.sizes, lang)}</dt><dd>{sizes}</dd></div>
            <div><dt>{t(c.channel.formats, lang)}</dt><dd>{spec.mimes.map((m) => m.split('/')[1].toUpperCase()).join(', ')}</dd></div>
            <div><dt>{t(c.channel.video, lang)}</dt><dd>{spec.video ? `MP4 · ${t(c.channel.upTo, lang)} ${spec.maxVideoSeconds}${t(c.channel.seconds, lang)}` : t(c.channel.noVideo, lang)}</dd></div>
          </dl>
          <p className="mn-note">{t(spec.note, lang)} {t(c.channel.specsNote, lang)}</p>
        </div>
      </section>

      {(action === 'interest') && (
        <section className="mn-section mn-interest" aria-labelledby="interest-h">
          <h2 id="interest-h">{t(c.channel.interestTitle, lang)}</h2>
          <p className="mn-lead-sm">{t(c.channel.interestText, lang)}</p>
          <PrivateTool tool="interest" inputs={{channel,lang}} error={t({en:'Please sign in again.',es:'Vuelva a iniciar sesión.'},lang)} />
        </section>
      )}
      {action === 'none' && <p className="mn-callout" role="status">{t(c.channel.closed, lang)}</p>}
    </>
  );
}
