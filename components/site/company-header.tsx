'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DriveLanguageSwitcher, useSiteLocale } from '@/app/i18n/language-provider';
import { pathFor } from '@/lib/consulting/routes';
import { mnPath, type Lang } from '@/lib/media-network/routes';
import './company-header.css';

const labels = {
  en: ['About', 'Products', 'Consulting', 'Method', 'Contact', 'Menu', 'Company navigation'],
  es: ['Nosotros', 'Productos', 'Consultoría', 'Método', 'Contacto', 'Menú', 'Navegación de la empresa'],
  nl: ['Over ons', 'Producten', 'Advies', 'Werkwijze', 'Contact', 'Menu', 'Bedrijfsnavigatie'],
  de: ['Über uns', 'Produkte', 'Beratung', 'Methode', 'Kontakt', 'Menü', 'Unternehmensnavigation'],
  fr: ['À propos', 'Produits', 'Conseil', 'Méthode', 'Contact', 'Menu', 'Navigation de l’entreprise'],
  pt: ['Sobre nós', 'Produtos', 'Consultoria', 'Método', 'Contacto', 'Menu', 'Navegação da empresa'],
  ar: ['من نحن', 'المنتجات', 'الاستشارات', 'المنهجية', 'اتصل بنا', 'القائمة', 'التنقل بين أقسام الشركة'],
} satisfies Record<Lang, string[]>;

export function CompanyHeader({ lang, media = false }: { lang?: Lang; media?: boolean }) {
  const { locale } = useSiteLocale();
  const pathname = usePathname();
  const currentLang = lang ?? locale;
  const [about, products, consulting, method, contact, menu, navigation] = labels[currentLang];
  const base = '/';
  const links = [
    { label: about, href: '/about', current: pathname === '/about' },
    { label: products, href: '/products', current: pathname === '/products' },
    { label: consulting, href: pathFor(currentLang === 'es' ? 'es' : 'en', 'landing') },
    { label: 'SaaSolution Media', href: mnPath(currentLang, 'landing'), current: media },
    { label: method, href: base + '#method' },
    { label: contact, href: base + '#contact' },
  ];
  const items = links.map(link => <a key={link.href} href={link.href} aria-current={link.current ? 'page' : undefined}>{link.label}</a>);
  return <header className="company-header" data-i18n-skip dir={currentLang === 'ar' ? 'rtl' : 'ltr'}>
    <div className="company-nav">
      <Link href="/" className="company-logo" prefetch={false}>
        <span>SaaSolution <sup>SL</sup></span>
        <small>SaaSolution.es</small>
      </Link>
      <nav className="company-desktop-menu" aria-label={navigation}>{items}</nav>
      <details className="company-mobile-menu">
        <summary>{menu}<span aria-hidden="true">⌄</span></summary>
        <nav aria-label={navigation} onClick={event => {
          if ((event.target as HTMLElement).closest('a')) event.currentTarget.closest('details')?.removeAttribute('open');
        }}>{items}</nav>
      </details>
      <DriveLanguageSwitcher compact pageLocale={lang} />
    </div>
  </header>;
}

