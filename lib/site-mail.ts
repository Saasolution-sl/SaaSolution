import nodemailer from 'nodemailer';
import { sendMail, usingDevOutbox } from './media-network/mailer.ts';

type SiteMail = { from?: string; to: string; replyTo?: string; subject: string; text: string; html?: string };

/** Keep explicit product SMTP settings; otherwise use the authenticated shared transport.
 * Never report a public inquiry as delivered to an in-memory development outbox.
 */
export function siteMailer(prefix: 'CONSULTATION' | 'EDGE_BETA') {
  const host = process.env[`${prefix}_SMTP_HOST`];
  if (host) {
    const port = Number(process.env[`${prefix}_SMTP_PORT`] || 587);
    const user = process.env[`${prefix}_SMTP_USER`];
    const pass = process.env[`${prefix}_SMTP_PASSWORD`];
    const from = process.env[`${prefix}_FROM_EMAIL`];
    if (!user || !pass || !from || !Number.isInteger(port)) throw new Error('site_mail_configuration_incomplete');
    const transport = nodemailer.createTransport({
      host, port, secure: port === 465, requireTLS: port !== 465,
      auth: { user, pass }, tls: { minVersion: 'TLSv1.2' },
    });
    return { sendMail: (mail: SiteMail) => transport.sendMail({ ...mail, from, subject: mail.subject.replace(/[\r\n]+/g, ' ') }) };
  }
  return {
    async sendMail(mail: SiteMail) {
      if (usingDevOutbox()) throw new Error('site_mail_not_configured');
      // The shared n8n workflow delivers plain text, including all form answers.
      await sendMail({ to: mail.to, replyTo: mail.replyTo, subject: mail.subject, text: mail.text });
    },
  };
}

export const siteInbox = () => process.env.SITE_INQUIRY_EMAIL || process.env.MEDIA_NETWORK_NOTIFY_EMAIL || 'hello@saasolution.es';
