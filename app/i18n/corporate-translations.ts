import aboutTranslations from './about-translations.json';
import translations from './translations.json';
import manualOverrides from './manual-overrides.json';
import consultingTranslations from '../../lib/consulting/translations.json';
import type { Locale } from './language-provider';

type TranslationTable = Partial<Record<Exclude<Locale, 'en'>, Record<string, string>>>;
const generatedTable = translations as TranslationTable;
const overrideTable = manualOverrides as TranslationTable;
const consultingTable = consultingTranslations as TranslationTable;
const table = Object.fromEntries(
  (['es', 'nl', 'ar', 'pt', 'fr', 'de'] as const).map((locale) => [
    locale,
    { ...generatedTable[locale], ...consultingTable[locale], ...overrideTable[locale] },
  ]),
) as TranslationTable;
const renderedText = new WeakMap<Text, string>();
const renderedAttributes = new WeakMap<Element, Record<string, string>>();
const originalText = new WeakMap<Text, string>();
const originalAttributes = new WeakMap<Element, Record<string, string>>();

export function translatePage(locale: Locale) {
  const dictionary = locale === 'en' ? undefined : {
    ...table[locale],
    ...(window.location.pathname === '/about' ? (aboutTranslations as TranslationTable)[locale] : {}),
  };

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode() as Text | null;
  while (current) {
    const parent = current.parentElement;
    if (parent && !parent.closest('[data-i18n-skip], pre, code') && !['SCRIPT', 'STYLE', 'NOSCRIPT', 'PRE', 'CODE'].includes(parent.tagName)) {
      // React can reuse a text node for a new state (Sending → Sent).
      // Only restore cached source when this is still the text we last rendered.
      const currentValue = current.nodeValue ?? '';
      const source = renderedText.get(current) === currentValue
        ? originalText.get(current) ?? currentValue
        : currentValue;
      originalText.set(current, source);
      const match = source.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const key = match?.[2] ?? '';
      if (key) {
        const rendered = `${match?.[1] ?? ''}${dictionary?.[key] ?? key}${match?.[3] ?? ''}`;
        renderedText.set(current, rendered);
        if (current.nodeValue !== rendered) current.nodeValue = rendered;
      }
    }
    current = walker.nextNode() as Text | null;
  }

  document.querySelectorAll('[aria-label], [title], [placeholder]').forEach((element) => {
    if (element.closest('[data-i18n-skip]')) return;
    const stored = originalAttributes.get(element) ?? {};
    const rendered = renderedAttributes.get(element) ?? {};
    for (const attribute of ['aria-label', 'title', 'placeholder']) {
      const currentValue = element.getAttribute(attribute);
      const value = rendered[attribute] === currentValue ? stored[attribute] ?? currentValue : currentValue;
      if (!value) continue;
      stored[attribute] = value;
      rendered[attribute] = dictionary?.[value] ?? value;
      if (currentValue !== rendered[attribute]) element.setAttribute(attribute, rendered[attribute]);
    }
    originalAttributes.set(element, stored);
    renderedAttributes.set(element, rendered);
  });
}
