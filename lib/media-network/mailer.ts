import nodemailer from 'nodemailer';

/**
 * Outbound email. Production requires SMTP (MEDIA_NETWORK_SMTP_*). In development with no SMTP configured, messages go
 * to an in-memory outbox that the API can expose so flows are testable — this is DISABLED in production.
 */
export type Mail = { to: string; subject: string; text: string; replyTo?: string; headers?: Record<string, string> };
export const devOutbox: Mail[] = [];

const configured = () => Boolean(process.env.MEDIA_NETWORK_SMTP_HOST && process.env.MEDIA_NETWORK_SMTP_USER && process.env.MEDIA_NETWORK_SMTP_PASSWORD && process.env.MEDIA_NETWORK_FROM_EMAIL);
const automationConfigured = () => Boolean(process.env.MEDIA_NETWORK_N8N_MAIL_URL && process.env.MEDIA_NETWORK_N8N_SECRET);
export const mailerReady = () => automationConfigured() || configured() || process.env.NODE_ENV !== 'production';
export const usingDevOutbox = () => !automationConfigured() && !configured() && process.env.NODE_ENV !== 'production';

export async function sendMail(mail: Mail): Promise<void> {
  if (automationConfigured()) {
    const response = await fetch(process.env.MEDIA_NETWORK_N8N_MAIL_URL!, {
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer ' + process.env.MEDIA_NETWORK_N8N_SECRET},
      body:JSON.stringify({...mail, subject:mail.subject.replace(/[\r\n]+/g, ' ')}),
      signal:AbortSignal.timeout(30000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.delivered !== true) throw new Error('automation_delivery_failed');
    return;
  }
  if (!configured()) {
    if (process.env.NODE_ENV === 'production') throw new Error('mail_not_configured');
    devOutbox.push(mail);
    if (devOutbox.length > 50) devOutbox.shift();
    return;
  }
  const port = Number(process.env.MEDIA_NETWORK_SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.MEDIA_NETWORK_SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user: process.env.MEDIA_NETWORK_SMTP_USER, pass: process.env.MEDIA_NETWORK_SMTP_PASSWORD },
    tls: { minVersion: 'TLSv1.2' },
  });
  await transporter.sendMail({ from: process.env.MEDIA_NETWORK_FROM_EMAIL, ...mail, subject: mail.subject.replace(/[\r\n]+/g, ' ') });
}

/** Staff notification address for new submissions; defaults to the published contact address. */
export const staffInbox = () => process.env.MEDIA_NETWORK_NOTIFY_EMAIL || 'hello@saasolution.es';
