'use client';

import type { Lang } from '@/lib/health-check/questions';
import { tr, type SiteLocale } from '@/lib/consulting/content';
import { ui } from '@/lib/consulting/ui';
import { track } from '@/lib/consulting/analytics';
import { useSiteLocale } from '@/app/i18n/language-provider';

import { BOOKING_URL } from '@/lib/booking';

export function BookingCard({ lang }: { lang: Lang }) {
  const { locale } = useSiteLocale();
  const tl: SiteLocale = lang === 'es' ? 'es' : locale;
  const b = ui.booking;
  return (
    <section className="cx-booking" id="booking" aria-labelledby="booking-title" data-i18n-skip>
      <h2 id="booking-title">{tr(b.heading, tl)}</h2>
      <p>{tr(b.text, tl)}</p>
      <div className="cx-actions">
        <a className="cx-btn" href={BOOKING_URL} target="_blank" rel="noopener" onClick={() => track('booking_click', { location: 'booking-card', locale: tl })}>
          {tr(b.link, tl)} <span aria-hidden="true">↗</span>
        </a>
      </div>
      <p className="cx-note">{tr(b.note, tl)}</p>
    </section>
  );
}
