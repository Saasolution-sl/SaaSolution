'use client';

import { useEffect } from 'react';
import { useSiteLocale } from '../i18n/language-provider';

export function ConsultancyGateway() {
  const { locale } = useSiteLocale();
  const target = locale === 'es' ? '/es/consultoria-auditoria' : '/en/consulting-auditing';

  useEffect(() => { window.location.replace(target); }, [target]);

  return (
    <main className="consultancy-gateway">
      <p>Opening the consultancy page in your language…</p>
      <a href={target}>Continue to Consulting &amp; Auditing</a>
    </main>
  );
}
