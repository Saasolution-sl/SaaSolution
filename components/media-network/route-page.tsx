import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { channelByKey, channels } from '@/lib/media-network/catalog';
import { brand, c, pageNames, t } from '@/lib/media-network/content';
import { isChannelKey, mediaLocale, mnLangs, mnAlternates, mnPageKeys, mnResolve, mnUrl, MN_BASE_URL, type Lang, type MnPageKey } from '@/lib/media-network/routes';
import { MediaShell, type Crumb } from './shell';
import { Advertise, ChannelPage, Landing, Partners } from './pages';
import type { L } from '@/lib/media-network/types';

/** Slugs for [slug] routes (everything except the landing page, which has its own page file). */
export const childSlugs = () => mnPageKeys.filter((k) => k !== 'landing').map((slug) => ({ slug }));

function metaFor(key: MnPageKey): { title: L; description: L } {
  if (key === 'landing') return { title: c.landing.metaTitle, description: c.landing.metaDescription };
  if (key === 'advertise') return { title: c.advertise.metaTitle, description: c.advertise.metaDescription };
  if (key === 'partners') return { title: c.partners.metaTitle, description: c.partners.metaDescription };
  const ch = channelByKey(key)!;
  return {
    title: { en: `${ch.name.en} advertising â€” SaaSolution Media Network`, es: `Publicidad en ${ch.name.es} â€” SaaSolution Media Network` },
    description: { en: `${ch.tagline.en} ${ch.description.en}`.slice(0, 300), es: `${ch.tagline.es} ${ch.description.es}`.slice(0, 300) },
  };
}

export function metadataFor(lang: Lang, key: MnPageKey | null): Metadata {
  if (!key) return {};
  const meta = metaFor(key);
  const channel = isChannelKey(key) ? channelByKey(key) : undefined;
  const title = channel && lang !== 'en' && lang !== 'es' ? t(channel.name, lang) + ' — ' + brand.name : t(meta.title, lang);
  const description = channel ? [t(channel.tagline, lang), t(channel.description, lang)].join(' ').slice(0, 300) : t(meta.description, lang);
  const url = mnUrl(lang, key);
  return {
    title,
    description,
    alternates: { canonical: url, languages: mnAlternates(key) },
    openGraph: { type: 'website', url, siteName: brand.name, title, description, locale: mediaLocale[lang].replace('-', '_'), alternateLocale: mnLangs.filter(other => other !== lang).map(other => mediaLocale[other].replace('-', '_')), images: [{ url: `${MN_BASE_URL}/og.png` }] },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export const slugMetadata = async (lang: Lang, params: Promise<{ slug: string }>) => metadataFor(lang, mnResolve([(await params).slug]));

const organizationLd = { '@context': 'https://schema.org', '@type': 'Organization', name: brand.operator, url: MN_BASE_URL, email: brand.email, address: { '@type': 'PostalAddress', addressLocality: 'Ceuta', addressCountry: 'ES' } };

export async function MediaRoute({ lang, slug }: { lang: Lang; slug?: string }) {
  const key = mnResolve(slug ? [slug] : undefined);
  if (!key) notFound();
  const crumbs: Crumb[] = key === 'landing' ? [] : [{ label: key === 'advertise' ? pageNames.advertise : key === 'partners' ? pageNames.partners : channelByKey(key)!.name, page: key }];
  const structured: unknown[] = [];
  if (key === 'landing') {
    structured.push(organizationLd, {
      '@context': 'https://schema.org', '@type': 'ItemList', name: brand.name,
      itemListElement: channels.map((ch, i) => ({ '@type': 'ListItem', position: i + 1, url: mnUrl(lang, ch.key), name: t(ch.name, lang) })),
    });
  } else if (isChannelKey(key)) {
    const ch = channelByKey(key)!;
    structured.push({
      '@context': 'https://schema.org', '@type': 'Service', serviceType: 'Advertising', name: t(ch.name, lang), description: t(ch.description, lang),
      url: mnUrl(lang, key), inLanguage: lang, provider: { '@type': 'Organization', name: brand.operator, url: MN_BASE_URL },
      areaServed: { '@type': 'City', name: 'Ceuta', containedInPlace: { '@type': 'Country', name: 'Spain' } },
    });
  }
  return (
    <MediaShell lang={lang} page={key} crumbs={crumbs} structured={structured}>
      {key === 'landing' ? <Landing lang={lang} /> : key === 'advertise' ? <Advertise lang={lang} /> : key === 'partners' ? <Partners lang={lang} /> : <ChannelPage lang={lang} channel={key} />}
    </MediaShell>
  );
}
