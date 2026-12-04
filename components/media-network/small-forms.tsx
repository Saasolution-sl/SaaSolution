'use client';

import { localized } from '@/lib/media-network/localize';
import { useState } from 'react';
import type { Lang } from '@/lib/media-network/routes';
import type { ChannelKey } from '@/lib/media-network/types';

type Status = 'idle' | 'sending' | 'done' | 'error' | 'closed';

const s = {
  email: { en: 'Email', es: 'Correo electrónico' },
  name: { en: 'Name (optional)', es: 'Nombre (opcional)' },
  company: { en: 'Company (optional)', es: 'Empresa (opcional)' },
  consent: {
    en: 'I agree that SaaSolutions SL may email me about this channel only. I can withdraw at any time at hello@saasolution.es.',
    es: 'Acepto que SaaSolutions SL me escriba únicamente sobre este canal. Puedo retirar mi consentimiento en cualquier momento en hello@saasolution.es.',
  },
  send: { en: 'Register interest', es: 'Registrar interés' },
  sending: { en: 'Sending…', es: 'Enviando…' },
  done: { en: 'Thank you. We will write to you about this channel only.', es: 'Gracias. Le escribiremos solo sobre este canal.' },
  error: { en: 'Something went wrong. Please check the details and try again, or write to hello@saasolution.es.', es: 'Algo ha salido mal. Revise los datos e inténtelo de nuevo, o escriba a hello@saasolution.es.' },
  closed: { en: 'This channel is not accepting interest right now.', es: 'Este canal no acepta solicitudes de interés ahora mismo.' },
  kind: { en: 'Request type', es: 'Tipo de solicitud' },
  access: { en: 'Access my data', es: 'Acceder a mis datos' },
  erasure: { en: 'Erase my data', es: 'Suprimir mis datos' },
  rectification: { en: 'Correct my data', es: 'Rectificar mis datos' },
  dsrSend: { en: 'Send request', es: 'Enviar solicitud' },
  dsrDone: { en: 'Request received. We will verify your identity and reply within one month.', es: 'Solicitud recibida. Verificaremos su identidad y responderemos en el plazo de un mes.' },
};
const L = (v: { en: string; es: string }, lang: Lang) => localized(v, lang);

async function post(url: string, body: unknown): Promise<{ ok: boolean; status: number }> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status };
  } catch { return { ok: false, status: 0 }; }
}

export function InterestForm({ channel, lang }: { channel: ChannelKey; lang: Lang }) {
  const [status, setStatus] = useState<Status>('idle');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setStatus('sending');
    const r = await post('/api/media-network/interest', {
      channel, email: String(f.get('email') ?? ''), name: String(f.get('name') ?? '') || undefined, company: String(f.get('company') ?? '') || undefined,
      locale: lang, consent: f.get('consent') === 'on' ? true : false, website_hp: String(f.get('website_hp') ?? ''),
    });
    setStatus(r.ok ? 'done' : r.status === 409 ? 'closed' : 'error');
  }
  if (status === 'done') return <p role="status" className="mn-success">{L(s.done, lang)}</p>;
  return (
    <form onSubmit={submit} className="mn-form mn-form-inline" noValidate>
      <div className="mn-field"><label htmlFor={`i-email-${channel}`}>{L(s.email, lang)}</label><input id={`i-email-${channel}`} name="email" type="email" autoComplete="email" required /></div>
      <div className="mn-field"><label htmlFor={`i-name-${channel}`}>{L(s.name, lang)}</label><input id={`i-name-${channel}`} name="name" autoComplete="name" /></div>
      <div className="mn-field"><label htmlFor={`i-co-${channel}`}>{L(s.company, lang)}</label><input id={`i-co-${channel}`} name="company" autoComplete="organization" /></div>
      <input className="mn-hp" name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <label className="mn-check"><input type="checkbox" name="consent" required /> <span>{L(s.consent, lang)}</span></label>
      <button className="mn-btn" disabled={status === 'sending'}>{status === 'sending' ? L(s.sending, lang) : L(s.send, lang)}</button>
      <div aria-live="polite">
        {status === 'error' && <p className="mn-error">{L(s.error, lang)}</p>}
        {status === 'closed' && <p className="mn-error">{L(s.closed, lang)}</p>}
      </div>
    </form>
  );
}

export function DataRequestForm({ lang }: { lang: Lang }) {
  const [status, setStatus] = useState<Status>('idle');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setStatus('sending');
    const r = await post('/api/media-network/data-requests', { kind: String(f.get('kind')), email: String(f.get('email') ?? ''), website_hp: String(f.get('website_hp') ?? '') });
    setStatus(r.ok ? 'done' : 'error');
  }
  if (status === 'done') return <p role="status" className="mn-success">{L(s.dsrDone, lang)}</p>;
  return (
    <form onSubmit={submit} className="mn-form mn-form-inline" noValidate>
      <div className="mn-field"><label htmlFor="dsr-kind">{L(s.kind, lang)}</label>
        <select id="dsr-kind" name="kind" defaultValue="access"><option value="access">{L(s.access, lang)}</option><option value="erasure">{L(s.erasure, lang)}</option><option value="rectification">{L(s.rectification, lang)}</option></select></div>
      <div className="mn-field"><label htmlFor="dsr-email">{L(s.email, lang)}</label><input id="dsr-email" name="email" type="email" autoComplete="email" required /></div>
      <input className="mn-hp" name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="mn-btn mn-btn-ghost" disabled={status === 'sending'}>{status === 'sending' ? L(s.sending, lang) : L(s.dsrSend, lang)}</button>
      <div aria-live="polite">{status === 'error' && <p className="mn-error">{L(s.error, lang)}</p>}</div>
    </form>
  );
}
