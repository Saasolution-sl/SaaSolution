import type { Lang } from './routes.ts';
import ar from './locales/ar.json' with { type: 'json' };
import de from './locales/de.json' with { type: 'json' };
import fr from './locales/fr.json' with { type: 'json' };
import nl from './locales/nl.json' with { type: 'json' };
import pt from './locales/pt.json' with { type: 'json' };

const dictionaries: Record<Exclude<Lang, 'en' | 'es'>, Record<string, string>> = { ar, de, fr, nl, pt };

export function copyFor(lang: Lang, en: string, es: string): string {
  if (lang === 'es') return es;
  if (lang === 'en') return en;
  return dictionaries[lang][en] ?? en;
}

export function localized(label: { en: string; es: string }, lang: Lang): string {
  return copyFor(lang, label.en, label.es);
}
