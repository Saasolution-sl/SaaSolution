'use client';
import type { OnboardingIntent } from '@/lib/media-network/onboarding';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { mnWorkspacePath, type Lang } from '@/lib/media-network/routes';
import type { LoginCopy } from '@/lib/media-network/portal-login-copy';

async function api(path: string, init?: RequestInit) {
  try {
    const response = await fetch('/api/media-network/portal/' + path, {...init, headers:{'Content-Type':'application/json'}});
    return {ok:response.ok, status:response.status, json:await response.json()};
  } catch { return {ok:false, status:0, json:{}}; }
}

export function PortalLogin({lang, text, destination, intent}: {lang:Lang; text:LoginCopy; destination:string; intent?:OnboardingIntent}) {
  useEffect(() => {
    // Older sessions were visible only to the API. A successful /me migrates the existing cookie.
    if (intent) return;
    let active = true;
    api('me').then(r => { if (active && r.ok && (r.json.advertiser || r.json.partners?.length)) window.location.replace(destination); });
    return () => {active = false;};
  }, [destination, intent]);
  const [saved, setSaved] = useState<{id:string; token:string} | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const draft = JSON.parse(localStorage.getItem('mn-draft-v1') || 'null');
        if (typeof draft?.id === 'string' && typeof draft?.token === 'string') setSaved(draft);
      } catch { /* Missing or expired local record. */ }
    },0);
    return () => clearTimeout(timer);
  },[]);
  async function resume() {
    try {
      const result = await fetch('/api/media-network/workspace/resume',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(saved)});
      if (result.ok) window.location.assign(mnWorkspacePath(lang,'advertise')); else setMsg(text.generic);
    } catch { setMsg(text.generic); }
  }
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [dev, setDev] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const emailField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const switchingStep = useRef(false);
  useEffect(() => {
    if (switchingStep.current) (sent ? codeField : emailField).current?.focus();
  }, [sent]);

  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const r = await api(intent ? 'signup' : 'login', { method: 'POST', body: JSON.stringify({ email, locale: lang, intent }) });
    setBusy(false);
    if (r.ok) { switchingStep.current = true; setSent(true); setDev(r.json.devCode ?? null); } else setMsg(r.status === 429 ? text.tooMany : text.generic);
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const code = String(new FormData(e.currentTarget).get('code') ?? '');
    const r = await api(intent ? 'signup' : 'verify', { method: 'POST', body: JSON.stringify({ email, code, intent, locale: lang }) });
    setBusy(false);
    if (r.ok) window.location.assign(destination); else setMsg(r.status === 429 ? text.tooMany : text.badCode);
  }
  return (
    <section className="sm-portal-entry" aria-labelledby="login-h">
      <div className="sm-login-card">
        <div className="sm-login-cover">
          <h1 id="login-h">{text.title}</h1>
          <Image src="/media/fold.webp" alt="" width={870} height={870} sizes="(max-width: 720px) 25vw, 35vw" />
        </div>
        <div className="sm-login-body">
          <h2>{sent || intent ? text.verify : text.signIn}</h2>
          <p className="sm-login-help">{sent ? text.codeSent : text.intro}</p>
          {sent && <p className="sm-login-address"><bdi>{email}</bdi></p>}
          {sent ? (
            <form key="verify" onSubmit={verify} className="sm-form">
              <label htmlFor="pc">{text.code}
                <input ref={codeField} id="pc" name="code" dir="ltr" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required />
              </label>
              {dev && <p className="sm-login-help">{text.code} <code>{dev}</code></p>}
              <button className="sm-button" disabled={busy}>{text.signIn}</button>
              <button type="button" className="sm-login-link" disabled={busy} onClick={() => { setSent(false); setMsg(''); setDev(null); }}>{text.change}</button>
            </form>
          ) : (
            <form key="request" onSubmit={send} className="sm-form">
              <label htmlFor="pe">{text.email}
                <input ref={emailField} id="pe" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <button className="sm-button" disabled={busy}>{text.sendCode}</button>
            </form>
          )}
          <div role="status">{msg && <p className="sm-login-error">{msg}</p>}</div>
          {!intent && saved && <div className="sm-login-draft"><button type="button" className="sm-login-link" onClick={resume}>{text.resume}</button></div>}
        </div>
      </div>
    </section>
  );
}
