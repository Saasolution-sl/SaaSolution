import { BOOKING_URL } from '@/lib/booking';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import Image from 'next/image';
import { publicCopy } from '@/lib/media-network/public-copy';
import { mediaLocale, mnLangs, mnAlternates, mnPageKeys, mnPath, mnResolve, mnUrl, type Lang } from '@/lib/media-network/routes';
import { EnquiryForm } from './enquiry-form';
import { MediaSiteFrame } from './site-frame';

const brand = 'SaaSolution Media';

export const childSlugs = () => mnPageKeys.filter(key => key !== 'landing').map(slug => ({ slug }));

export function metadataFor(lang: Lang, key: ReturnType<typeof mnResolve>): Metadata {
  if (!key) return {};
  const copy = publicCopy[lang];
  const title = `${brand} — ${copy.headline}`;
  const url = mnUrl(lang, 'landing');
  const description = copy.intro;
  const images = [{ url: '/media/share.jpg', width: 1200, height: 630, alt: brand }];
  return {
    title, description,
    alternates: { canonical: url, languages: mnAlternates('landing') },
    openGraph: {
      type: 'website', siteName: brand, url, title, description, images,
      locale: mediaLocale[lang].replace('-', '_'),
      alternateLocale: mnLangs.filter(other => other !== lang).map(other => mediaLocale[other].replace('-', '_')),
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export const slugMetadata = async (lang: Lang, params: Promise<{ slug: string }>) =>
  metadataFor(lang, mnResolve([(await params).slug]));

export function MediaRoute({ lang, slug }: { lang: Lang; slug?: string }) {
  const key = mnResolve(slug ? [slug] : undefined);
  if (!key) notFound();
  const home = mnPath(lang, 'landing');
  if (key !== 'landing') permanentRedirect(`${home}#${key === 'partners' ? 'partners' : 'businesses'}`);
  const copy = publicCopy[lang];
  const words = copy.headline.split(' ');
  const ending = words.pop();
  const structured = { '@context': 'https://schema.org', '@type': 'WebPage', name: `${brand} — ${copy.headline}`, description: copy.intro, inLanguage: lang, url: mnUrl(lang, 'landing'), about: { '@type': 'Organization', name: brand } };
  return <MediaSiteFrame lang={lang}>
    <section className="sm-hero sm-wrap" aria-labelledby="sm-title">
      <div className="sm-hero-copy">
        <p className="sm-kicker"><span aria-hidden="true" />{copy.subheading}</p>
        <h1 id="sm-title">{words.join(' ')} <em>{ending}</em></h1>
        <p className="sm-intro">{copy.intro}</p>
        <div className="sm-actions">
          <a className="sm-button" href={BOOKING_URL}>{copy.contactCta}</a>
          <a className="sm-button sm-outline" href={'/media-network/signup/' + lang + '/partners'}>{copy.partnerCta}</a>
        </div>
      </div>
      <div className="sm-art" aria-hidden="true">
        <Image src="/media/fold.webp" alt="" width={870} height={870} sizes="(max-width: 700px) 85vw, 48vw" preload />
      </div>
    </section>
    <section className="sm-mission" aria-labelledby="mission-heading"><div className="sm-wrap sm-split">
      <h2 className="sm-label" id="mission-heading">{copy.missionTitle}</h2>
      <div><p className="sm-statement">{copy.missionLead}</p><p className="sm-description">{copy.missionBody}</p></div>
    </div></section>
    <div className="sm-audiences sm-wrap">
      <section id="businesses">
        <h2>{copy.businessTitle}</h2><p>{copy.businessBody}</p>
        <ul>{copy.businessPoints.map(point => <li key={point}>{point}</li>)}</ul>
        <a className="sm-text-link" href={'/media-network/signup/' + lang + '/advertise'}>{copy.businessCta}</a>
      </section>
      <section id="partners">
        <h2>{copy.partnersTitle}</h2><p>{copy.partnersBody}</p>
        <a className="sm-text-link" href={'/media-network/signup/' + lang + '/partners'}>{copy.partnersCta}</a>
      </section>
    </div>
    <section className="sm-approach" aria-labelledby="approach-heading"><div className="sm-wrap">
      <h2 className="sm-label" id="approach-heading">{copy.approachTitle}</h2>
      <ul>{copy.pillars.map((pillar, index) => <li key={pillar}><span aria-hidden="true" className={`sm-symbol sm-symbol-${index}`} />{pillar}</li>)}</ul>
    </div></section>
    <section id="contact" className="sm-contact" aria-labelledby="contact-heading">
      <span id="contact-advertising" /><span id="contact-partnership" />
      <div className="sm-wrap sm-split">
        <div><h2 id="contact-heading">{copy.contactTitle}</h2><p>{copy.contactIntro}</p><a className="sm-text-link" href="mailto:hello@saasolution.es">hello@saasolution.es</a></div>
        <EnquiryForm lang={lang} labels={copy.form} />
      </div>
    </section>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }} />
  </MediaSiteFrame>;
}
