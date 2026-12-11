'use client';

import { useSiteLocale } from '@/app/i18n/language-provider';
import { mnPath } from '@/lib/media-network/routes';

/** Follow the visitor’s language through to the Media homepage. */
export function MediaNetworkLink({ label = 'SaaSolution Media', className }: { label?: string; className?: string }) {
  const { locale } = useSiteLocale();
  return <a href={mnPath(locale, 'landing')} className={className} data-i18n-skip>{label}</a>;
}
