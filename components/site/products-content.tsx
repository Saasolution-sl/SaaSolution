'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSiteLocale } from '../../app/i18n/language-provider';
import translations from '../../app/i18n/products-translations.json';
import { products, hospitalityProductIds, type Audience, type Product } from '../../lib/products';

export function ProductsContent() {
  const { locale } = useSiteLocale();
  const [audience, setAudience] = useState<Audience | 'All products'>('All products');
  const dictionary: Record<string, string> = locale === 'en' ? {} : translations[locale];
  const t = (text: string) => dictionary[text] ?? text;
  const title = t('Products — SaaSolution SL');
  const description = t('Explore SaaSolution SL products for governments, businesses and partners.');

  useEffect(() => {
    const previousTitle = document.title;
    const meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute('content');
    document.querySelector('title')?.replaceChildren(document.createTextNode(title));
    meta?.setAttribute('content', description);
    return () => { document.querySelector('title')?.replaceChildren(document.createTextNode(previousTitle)); if (previousDescription) meta?.setAttribute('content', previousDescription); };
  }, [title, description]);

  useEffect(() => {
    // Images have fixed aspect ratios. Re-align after locale/font layout settles,
    // including initial loading and history navigation; never hide anchor targets.
    let frame = 0;
    const align = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const hash = window.location.hash.slice(1);
        const id = hash === 'drive-edge' ? 'drive' : hash;
        if (products.some(product => product.id === id)) document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    };
    align();
    let active = true;
    document.fonts.ready.then(() => { if (active) align(); });
    window.addEventListener('hashchange', align);
    window.addEventListener('popstate', align);
    window.addEventListener('pageshow', align);
    return () => { active = false; cancelAnimationFrame(frame); window.removeEventListener('hashchange', align); window.removeEventListener('popstate', align); window.removeEventListener('pageshow', align); };
  }, [locale]);

  const visual = (product: Product) => <div className={`products-visual products-visual-${product.id}`}>
    {product.image ? <Image src={product.image} alt={`${product.name} — ${t('Product artwork')}`} fill sizes="(max-width: 700px) 90vw, 600px" style={{ objectFit: 'contain' }} /> : product.id === 'connectgrid' ? <svg viewBox="0 0 120 120" className="products-grid-mark" aria-hidden="true"><path d="M28 28 60 60 92 28M28 92 60 60 92 92" /><rect x="43" y="43" width="34" height="34" rx="8" /><circle cx="28" cy="28" r="7" /><circle cx="92" cy="28" r="7" /><circle cx="28" cy="92" r="7" /><circle cx="92" cy="92" r="7" /><circle cx="60" cy="60" r="9" /></svg> : <span aria-hidden="true">{product.name}</span>}
  </div>;

  const renderProduct = (product: Product, grouped = false) => {
    const Heading = grouped ? 'h3' : 'h2';
    return <section id={product.id} key={product.id} className="products-detail" aria-labelledby={`${product.id}-title`}>
        {product.id === 'drive' && <span id="drive-edge" className="products-legacy-anchor" aria-hidden="true" />}
        {visual(product)}
        <div>
          <div className="products-tags">{product.status && <span className="products-status">{t(product.status)}</span>}<span>{product.audience.map(t).join(' · ')}</span></div>
          <Heading id={`${product.id}-title`}>{product.name}</Heading>
          <p className="products-summary">{t(product.summary)}</p><p>{t(product.benefit)}</p>
          <div className="products-actions">
            {product.internal && <a className="products-button" href={product.internal}>{t('Explore product')} <span aria-hidden="true">↗</span></a>}
            {product.website && <a className="products-text-link" href={product.website}>{t('Visit website')} <span aria-hidden="true">↗</span></a>}
            {product.features && <a className="products-text-link" href={product.features}>{t('View features')}</a>}
            <a className="products-text-link" href={product.pricing ?? product.contact ?? 'mailto:hello@saasolution.es'}>{t(product.pricing ? 'View pricing' : 'Contact us')}</a>
          </div>
        </div>
      </section>;
  };

  return <main data-i18n-skip id="products-content">
    <a className="products-skip" href="#catalogue">{t('Skip to products')}</a>
    <section className="products-wrap products-intro">
      <p className="products-eyebrow">SaaSolution SL / {t('Products')}</p>
      <h1>{t('Useful software.')}<br /><em>{t('Find your fit.')}</em></h1>
      <p className="products-lead">{t('We develop products for governments, businesses and partners. Explore the tools, their uses and where to learn more.')}</p>
      <a className="products-button" href="#catalogue">{t('All products')} <span aria-hidden="true">↓</span></a>
    </section>
    <section className="products-featured" aria-labelledby="featured-heading">
      <div className="products-wrap">
        <p className="products-eyebrow">{t('Featured products')}</p>
        <h2 id="featured-heading">{t('Four places to start.')}</h2>
        <div className="products-feature-grid">{products.slice(0, 4).map((product, index) => <a href={`#${product.id}`} className="products-feature" key={product.id}>
          {visual(product)}<span className="products-number">0{index + 1}</span><h3>{product.name}</h3><p>{t(product.summary)}</p><span className="products-text-link">{t('Explore product')} <span aria-hidden="true">↗</span></span>
        </a>)}</div>
      </div>
    </section>
    <section className="products-wrap products-directory" id="catalogue" aria-labelledby="catalogue-heading">
      <p className="products-eyebrow">{t('Browse by audience')}</p><h2 id="catalogue-heading">{t('Your organisation. Your tools.')}</h2>
      <p>{t('Partners are organisations collaborating in delivery or operations.')}</p>
      <div className="products-filters" role="group" aria-label={t('Browse by audience')}>
        {(['All products', 'Governments', 'Businesses', 'Partners'] as const).map(item => <button key={item} type="button" aria-pressed={audience === item} onClick={() => setAudience(item)}>{t(item)}</button>)}
      </div>
      <nav className="products-directory-links" aria-label={t('Product directory')} aria-live="polite">
        {products.filter(product => audience === 'All products' || product.audience.includes(audience)).map(product => <a key={product.id} href={`#${product.id}`}>{product.name}<span aria-hidden="true">↘</span></a>)}
      </nav>
    </section>
    <div className="products-wrap products-sections">
      {products.slice(0, 3).map(product => renderProduct(product))}
      <section className="products-hospitality-group" aria-labelledby="hospitality-heading">
        <div className="products-group-heading"><p className="products-eyebrow">{t('Connected hospitality')}</p><h2 id="hospitality-heading">{t('Hospitality applications')}</h2></div>
        {products.filter(product => hospitalityProductIds.includes(product.id)).map(product => renderProduct(product, true))}

    <section className="products-connected">
      <div className="products-wrap"><p className="products-eyebrow">{t('Connected hospitality')}</p><h2>{t('Guest experience meets operations.')}</h2>
        <p>{t('HospitalityTV serves guests in the room. HospitalityOps supports cleaning and maintenance teams. Both complement hospitalityOS within its hospitality ecosystem.')}</p>
        <p>{t('The official HospitalityOps site documents Hostfully booking sync, TTLock monitoring and WhatsApp task updates. Additional PMS integrations are on the HospitalityOS roadmap.')}</p>
        <a className="products-text-link" href="https://hospitalityops.es/en#integrations">{t('View integrations')} ↗</a>
        <a className="products-text-link" href="https://hospitalityos.es/en#roadmap">{t('View roadmap')} ↗</a>
      </div>
    </section>
      </section>
      {products.slice(3).filter(product => !hospitalityProductIds.includes(product.id)).map(product => renderProduct(product))}
    </div>
    <aside className="products-wrap products-services"><p className="products-eyebrow">{t('Beyond products')}</p><h2>{t('Need a tailored solution?')}</h2><p>{t('Talk to us about custom development or skilled professionals for your organisation.')}</p><Link className="products-button" href="/#contact">{t('Discuss your service needs')} ↗</Link></aside>
  </main>;
}
