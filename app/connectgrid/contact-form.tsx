'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import styles from './page.module.css';

const contactEmail = 'hello@saasolution.es';

export function ConnectGridContactForm() {
  const [startedAt] = useState(() => Date.now());
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');
  async function prepareInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('sending');
    setMessage('');
    try {
      const response = await fetch('/api/consultation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: data.get('fullName'), organization: data.get('organization'),
          country: data.get('country'), email: data.get('email'),
          organizationType: data.get('organizationType') === 'Public Sector' ? 'public' : 'private',
          service: 'ai', language: 'en', privacyAccepted: data.get('consent') === 'on',
          message: '[ConnectGrid · ' + data.get('interest') + '] ' + data.get('projectDescription'),
          website: data.get('website'), startedAt,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error === 'stale' ? 'Please spend a few seconds completing the form, or reload it if it has expired.' : 'Your inquiry could not be sent. Please check your answers and try again, or email us directly.');
      setStatus('sent');
      setMessage('Your inquiry reached our team. Reference: ' + result.reference + (result.acknowledged === false ? '. We could not deliver your confirmation email; keep this reference.' : '. A confirmation has been sent to your email.'));
      form.reset();
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Unable to send. Please try again.');
    }
  }

  return (
    <form className={styles.form} onSubmit={prepareInquiry}>
      <div hidden aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className={styles.fieldGrid}>
        <Field label="Full name" name="fullName" placeholder="Your full name" />
        <Field label="Organization" name="organization" placeholder="Organization name" />
        <Field label="Country" name="country" placeholder="Country" />
        <Field label="Business email" name="email" placeholder="you@organization.com" type="email" />
      </div>
      <ChoiceGroup label="Organization type" name="organizationType" options={['Public Sector', 'Commercial']} />
      <label className={styles.field} htmlFor="connectgrid-project">
        <span>Integration needs or project description</span>
        <textarea id="connectgrid-project" name="projectDescription" placeholder="Which systems, workflows, or organizations need to connect?" minLength={10} maxLength={1900} required />
      </label>
      <ChoiceGroup label="Interest" name="interest" options={['Consultation', 'Pilot', 'Partnership']} />
      <label className={styles.consent}>
        <input name="consent" required type="checkbox" />
        <span>I agree that SaaSolution may use these details to respond to this inquiry. Read our <Link href="/privacy">privacy policy</Link>.</span>
      </label>
      <div className={styles.submitRow}>
        <p>Your inquiry is delivered securely to our team by email. This form does not create an account.</p>
        <button type="submit" disabled={status === 'sending' || status === 'sent'}>{status === 'sending' ? 'Sending…' : status === 'sent' ? 'Inquiry sent' : 'Send inquiry'}</button>
      </div>
      <p role="status" aria-live="polite">{message}</p>
      <a className={styles.emailFallback} href={`mailto:${contactEmail}`}>Or email {contactEmail} directly</a>
    </form>
  );
}

function Field({ label, name, placeholder, type = 'text' }: { label: string; name: string; placeholder: string; type?: string }) {
  const id = `connectgrid-${name}`;
  return <label className={styles.field} htmlFor={id}><span>{label}</span><input id={id} name={name} placeholder={placeholder} required type={type} /></label>;
}

function ChoiceGroup({ label, name, options }: { label: string; name: string; options: string[] }) {
  return (
    <fieldset className={styles.choices}>
      <legend>{label}</legend>
      <div>{options.map((option) => <label key={option}><input name={name} required type="radio" value={option} /><span>{option}</span></label>)}</div>
    </fieldset>
  );
}
