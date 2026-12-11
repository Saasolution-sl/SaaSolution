'use client';

import { useState } from 'react';
import { PrivateTool } from './private-tool';

type SignedIn = {auth:{key:string;mfa:string}; me:{id:string;name:string;role:string}};

export function StaffLogin() {
  const [inputs, setInputs] = useState<SignedIn | null>(null);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const auth = {key:String(form.get('key')).trim(), mfa:String(form.get('mfa') ?? '').trim()};
    setBusy(true);
    try {
      const result = await fetch('/api/media-network/workspace/session',{method:'POST',
        headers:{Authorization:'Bearer ' + auth.key,'X-MFA-Code':auth.mfa}});
      if (result.ok) setInputs({auth, me:await result.json()});
      else setMessage('Sign-in failed. Check your credential and authenticator code.');
    } catch {setMessage('Sign-in is unavailable. Please try again.');}
    finally {setBusy(false);}
  }
  if (inputs) return <PrivateTool tool="admin" inputs={inputs} error="Please sign in again."/>;
  return <form onSubmit={login} className="mn-form mn-admin-login">
    <h1>Staff sign-in</h1>
    <div className="mn-field"><label htmlFor="key">Access credential</label><input id="key" name="key" type="password" autoComplete="off" required/></div>
    <div className="mn-field"><label htmlFor="mfa">Authenticator code</label><input id="mfa" name="mfa" inputMode="numeric" maxLength={6} autoComplete="one-time-code"/></div>
    <button className="mn-btn" disabled={busy}>Sign in</button>
    <p role="status">{message}</p>
  </form>;
}

