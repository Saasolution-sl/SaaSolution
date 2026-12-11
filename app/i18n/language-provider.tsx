'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { equivalentPath } from '../../lib/consulting/routes';
import { mediaPathLang, mnEquivalentPath } from '../../lib/media-network/routes';

export type Locale = 'en' | 'es' | 'nl' | 'ar' | 'pt' | 'fr' | 'de';

const selectorLabel: Record<Locale, string> = { en: 'Choose language', es: 'Elegir idioma', nl: 'Taal kiezen', ar: 'اختيار اللغة', pt: 'Escolher idioma', fr: 'Choisir la langue', de: 'Sprache auswählen' };

const languages: { code: Locale; name: string; nativeName: string }[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
];

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState<Locale>('en');
  const pathname = usePathname();

  useEffect(() => {
    const saved = window.localStorage.getItem('saasolution-language') as Locale | null;
    const browser = window.navigator.language.slice(0, 2).toLowerCase() as Locale;
    // Language-prefixed pages (/en/…, /es/…) are authored in that language: the URL wins over the saved preference.
    const fromPath = /^\/(en|es)(\/|$)/.exec(window.location.pathname)?.[1] as Locale | undefined;
    let supported: Locale = languages.some((language) => language.code === saved)
      ? (saved as Locale)
      : languages.some((language) => language.code === browser) ? browser : 'en';
    // /es pages are Spanish; /en pages are English (or the visitor's chosen non-Spanish language, translated on screen).
    if (fromPath === 'es') supported = 'es';
    else if (fromPath === 'en' && supported === 'es') supported = 'en';
    supported = mediaPathLang(pathname) ?? supported;
    const updateTimer = window.setTimeout(() => updateLocale(supported ?? 'en'), 0);
    return () => window.clearTimeout(updateTimer);
  }, [pathname]);

  useEffect(() => {
    const pageLocale = mediaPathLang(pathname);
    const activeLocale = pageLocale ?? locale;
    document.documentElement.lang = activeLocale;
    document.documentElement.dir = activeLocale === 'ar' ? 'rtl' : 'ltr';
    if (pageLocale) return;

    let active = true;
    let observer: MutationObserver | undefined;
    void import('./corporate-translations').then(({ translatePage }) => {
      if (!active) return;
      translatePage(locale);
      observer = new MutationObserver(() => translatePage(locale));
      observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    });
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [locale, pathname]);

  const setLocale = useCallback((nextLocale: Locale) => {
    window.localStorage.setItem('saasolution-language', nextLocale);
    const location = window.location;
    const mediaDestination = mnEquivalentPath(location.pathname, nextLocale);
    if (mediaDestination && mediaDestination !== location.pathname) {
      location.assign(mediaDestination + location.search + location.hash);
      return;
    }
    // Consulting pages exist natively in English and Spanish: move to the equivalent page when crossing between them.
    const current = /^\/(en|es)(\/|$)/.exec(window.location.pathname)?.[1];
    const target = nextLocale === 'es' ? 'es' : 'en';
    if (current && current !== target) {
      const destination = equivalentPath(window.location.pathname, target);
      if (destination) { window.location.assign(destination); return; }
    }
    updateLocale(nextLocale);
  }, []);

  return <LanguageContext.Provider value={{ locale, setLocale }}>{children}</LanguageContext.Provider>;
}

export function useSiteLocale() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useSiteLocale must be used inside LanguageProvider');
  return context;
}

function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageSwitcher must be used inside LanguageProvider');
  return context;
}

export function CompanyLanguageSwitcher() {
  const { locale, setLocale } = useLanguage();
  return (
    <div className="company-languages" aria-label="Language selector" data-i18n-skip>
      {languages.map((language) => (
        <button
          type="button"
          className={locale === language.code ? 'active' : undefined}
          aria-pressed={locale === language.code}
          aria-label={`Change language to ${language.name}`}
          title={language.nativeName}
          onClick={() => setLocale(language.code)}
          key={language.code}
        >
          {language.code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function DriveLanguageSwitcher({ compact = false, pageLocale }: { compact?: boolean; pageLocale?: Locale }) {
  const language = useLanguage();
  const locale = pageLocale ?? language.locale;
  const setLocale = language.setLocale;
  const details = useRef<HTMLDetailsElement>(null);
  return (
    <details className={`drive-language${compact ? ' compact' : ''}`} ref={details} data-i18n-skip>
      <summary aria-label={selectorLabel[locale]}><span>◎</span> {locale.toUpperCase()}</summary>
      <div>
        {languages.map((language) => (
          <button
            type="button"
            className={locale === language.code ? 'active' : undefined}
            aria-pressed={locale === language.code}
            title={language.nativeName}
            onClick={() => {
              setLocale(language.code);
              details.current?.removeAttribute('open');
            }}
            key={language.code}
          >
            <b>{language.code.toUpperCase()}</b><span>{language.nativeName}</span>
          </button>
        ))}
      </div>
    </details>
  );
}
