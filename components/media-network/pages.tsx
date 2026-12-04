import Link from 'next/link';
import { channelByKey, channels, industryLabels } from '@/lib/media-network/catalog';
import { brand, c, t } from '@/lib/media-network/content';
import { allChannelStatuses,channelDirectory } from '@/lib/media-network/inventory';
import { mnPath, type Lang } from '@/lib/media-network/routes';
import { read } from '@/lib/media-network/store';
import { channelAction, partnerIndustries, statusLabels, type AvailabilityStatus, type ChannelKey } from '@/lib/media-network/types';
import { ChannelVisual } from './visuals';
import { CampaignWizard } from './campaign-wizard';
import { PartnerForm } from './partner-form';
import { DataRequestForm, InterestForm } from './small-forms';

/** Live channel availability (60 s cache, refreshed immediately when an administrator changes a channel). */
export const getStatuses = () => read((tx) => allChannelStatuses(tx));

export function StatusBadge({ status, lang }: { status: AvailabilityStatus; lang: Lang }) {
  return <span className={`mn-badge mn-badge-${status}`}><span aria-hidden="true" className="mn-dot" />{t(statusLabels[status], lang)}</span>;
}

function ChannelCard({ ch, status, lang }: { ch: (typeof channels)[number]; status: AvailabilityStatus; lang: Lang }) {
  return (
    <li className="mn-card">
      <div className="mn-card-top"><span className="mn-phase">{t(c.channel.phase, lang)} {ch.phase}</span><StatusBadge status={status} lang={lang} /></div>
      <ChannelVisual channel={ch.key} label={`${t(ch.name, lang)} — ${t(c.channel.conceptual, lang)}`} />
      <h3><Link href={mnPath(lang, ch.key)}>{t(ch.name, lang)}</Link></h3>
      <p>{t(ch.tagline, lang)}</p>
    </li>
  );
}

export async function Landing({ lang }: { lang: Lang }) {
  const statuses = await getStatuses();
  const L = c.landing;
  return (
    <>
      <section className="mn-hero">
        <p className="mn-eyebrow">{t(L.eyebrow, lang)}</p>
        <h1>{t(L.h1, lang)}</h1>
        <p className="mn-lead">{t(L.lead, lang)}</p>
        <div className="mn-journeys" aria-labelledby="journeys">
          <h2 id="journeys" className="mn-sr">{t(L.journeysTitle, lang)}</h2>
          <article className="mn-journey mn-journey-adv">
            <h3>{t(L.adv.title, lang)}</h3><p>{t(L.adv.text, lang)}</p>
            <Link className="mn-btn" href={mnPath(lang, 'advertise')}>{t(L.adv.cta, lang)} <span aria-hidden="true">→</span></Link>
          </article>
          <article className="mn-journey mn-journey-par">
            <h3>{t(L.par.title, lang)}</h3><p>{t(L.par.text, lang)}</p>
            <Link className="mn-btn mn-btn-light" href={mnPath(lang, 'partners')}>{t(L.par.cta, lang)} <span aria-hidden="true">→</span></Link>
          </article>
        </div>
      </section>

      <section className="mn-section" id="channels" aria-labelledby="channels-h">
        <h2 id="channels-h">{t(L.channelsTitle, lang)}</h2>
        <p className="mn-lead-sm">{t(L.channelsLead, lang)}</p>
        <ul className="mn-grid">{channels.map((ch) => <ChannelCard key={ch.key} ch={ch} status={statuses[ch.key]} lang={lang} />)}</ul>
        <p className="mn-caption">{t(c.channel.conceptual, lang)}</p>
      </section>

      <section className="mn-section mn-two" aria-labelledby="honest-h">
        <div><h2 id="honest-h">{t(L.honestTitle, lang)}</h2>
          <ul className="mn-list">{L.honest[lang].map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div><h2>{t(L.trustTitle, lang)}</h2>
          <ul className="mn-list mn-list-check">{L.trust[lang].map((x) => <li key={x}>{x}</li>)}</ul></div>
      </section>

      <section className="mn-section" aria-labelledby="how-h">
        <h2 id="how-h">{t(L.howTitle, lang)}</h2>
        <ol className="mn-steps">{L.steps[lang].map(([h, p], i) => <li key={h}><span className="mn-step-n">{i + 1}</span><h3>{h}</h3><p>{p}</p></li>)}</ol>
      </section>

      <section className="mn-section" aria-labelledby="road-h">
        <h2 id="road-h">{t(L.roadmapTitle, lang)}</h2>
        <ol className="mn-roadmap">{L.phases[lang].map((p) => <li key={p}>{p}</li>)}</ol>
      </section>

      <section className="mn-section mn-privacy" aria-labelledby="dsr-h">
        <h2 id="dsr-h">{lang === 'es' ? 'Sus derechos sobre sus datos' : 'Your data rights'}</h2>
        <p className="mn-lead-sm">{lang === 'es' ? 'Puede solicitar el acceso, la rectificación o la supresión de sus datos. Verificaremos su identidad y responderemos en un mes.' : 'You can ask for access to, correction of or deletion of your data. We verify your identity and reply within one month.'}</p>
        <DataRequestForm lang={lang} />
      </section>
    </>
  );
}

export async function Advertise({ lang }: { lang: Lang }) {
  const {statuses,choices}=await read(tx=>({statuses:allChannelStatuses(tx),choices:channelDirectory(tx)}));
  return (
    <>
      <section className="mn-hero mn-hero-compact">
        <h1>{t(c.advertise.h1, lang)}</h1>
        <p className="mn-lead">{t(c.advertise.lead, lang)}</p>
      </section>
      <CampaignWizard lang={lang} statuses={statuses} choices={choices}/>
    </>
  );
}

export function Partners({ lang }: { lang: Lang }) {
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
      <PartnerForm lang={lang} industries={partnerIndustries.map((k) => ({ key: k, label: t(industryLabels[k], lang) }))} />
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
            {action === 'campaign' && <Link className="mn-btn" href={`${mnPath(lang, 'advertise')}?channel=${channel}`}>{t(c.channel.advertise, lang)} →</Link>}
            {action === 'quotation' && <Link className="mn-btn" href={`${mnPath(lang, 'advertise')}?channel=${channel}`}>{t(c.channel.quote, lang)} →</Link>}
            <Link className="mn-btn mn-btn-ghost" href={`${mnPath(lang, 'partners')}?industry=${ch.partnerIndustry}`}>{t(c.channel.partner, lang)}</Link>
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
          <InterestForm channel={channel} lang={lang} />
        </section>
      )}
      {action === 'none' && <p className="mn-callout" role="status">{t(c.channel.closed, lang)}</p>}
    </>
  );
}
