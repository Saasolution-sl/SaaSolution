'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PublicCopy } from '@/lib/media-network/public-copy';
import type { Lang } from '@/lib/media-network/routes';

const categories = ['advertising', 'partnership', 'general'] as const;
const targets: Record<string, (typeof categories)[number]> = {
  '#contact-advertising': 'advertising', '#contact-partnership': 'partnership', '#contact': 'general',
};

export function EnquiryForm({ lang, labels }: { lang: Lang; labels: PublicCopy['form'] }) {
  const select = useRef<HTMLSelectElement>(null);
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');

  useEffect(() => {
    function choose(hash: string) {
      if (select.current && targets[hash]) select.current.value = targets[hash];
    }
    const sync = () => choose(location.hash);
    function follow(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest('a[href^="#contact"]');
      if (link) choose(link.getAttribute('href') || '');
    }
    sync();
    window.addEventListener('hashchange', sync);
    document.addEventListener('click', follow);
    return () => {
      window.removeEventListener('hashchange', sync);
      document.removeEventListener('click', follow);
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'pending') return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setStatus('pending');
    try {
      const response = await fetch('/api/media-network/enquiries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(fields), locale: lang, consent: fields.has('consent') }),
      });
      if (!response.ok) throw new Error('delivery');
      form.reset();
      setStatus('success');
    } catch { setStatus('error'); }
  }

  return <form className="sm-form" onSubmit={submit} onChange={() => { if (status !== 'pending') setStatus('idle'); }}>
    <div className="sm-fields">
      <label>{labels.name}<input name="name" autoComplete="name" required maxLength={100} /></label>
      <label>{labels.email}<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>{labels.company}<input name="company" autoComplete="organization" maxLength={160} /></label>
      <label>{labels.category}<select name="category" ref={select} defaultValue="general">
        {categories.map(category => <option key={category} value={category}>{labels[category]}</option>)}
      </select></label>
    </div>
    <label>{labels.message}<textarea name="message" rows={4} maxLength={4000} required /></label>
    <input name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sm-trap" />
    <label className="sm-consent"><input name="consent" type="checkbox" required /><span>{labels.consent}</span></label>
    <button className="sm-button" disabled={status === 'pending'}>{status === 'pending' ? labels.pending : labels.submit}</button>
    <div role="status" aria-live="polite">{status === 'success' ? labels.success : status === 'error' ? labels.error : ''}</div>
  </form>;
}
