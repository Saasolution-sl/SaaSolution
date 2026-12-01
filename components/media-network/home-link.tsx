'use client';

import { useSiteLocale } from '@/app/i18n/language-provider';
import { mnPath } from '@/lib/media-network/routes';

/** Link to Media Network that follows the visitor's language (Spanish → /es/media-network). */
export function MediaNetworkLink({ label = 'Media Network', className }: { label?: string; className?: string }) {
  const { locale } = useSiteLocale();
  return <a href={mnPath(locale === 'es' ? 'es' : 'en', 'landing')} className={className} data-i18n-skip>{label}</a>;
}
