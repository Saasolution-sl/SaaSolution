import test from 'node:test';
import assert from 'node:assert/strict';
import { siteMailer } from './site-mail.ts';

test('public enquiries require real delivery and use authenticated shared mail', async () => {
  const keys = ['CONSULTATION_SMTP_HOST','EDGE_BETA_SMTP_HOST','MEDIA_NETWORK_SMTP_HOST','MEDIA_NETWORK_SMTP_USER','MEDIA_NETWORK_SMTP_PASSWORD','MEDIA_NETWORK_FROM_EMAIL','MEDIA_NETWORK_N8N_MAIL_URL','MEDIA_NETWORK_N8N_SECRET'];
  const original = Object.fromEntries(keys.map(key => [key,process.env[key]]));
  const originalFetch = globalThis.fetch;
  try {
    for (const key of keys) delete process.env[key];
    const mail = { to: 'qa@example.test', subject: 'Test\r\nsubject', text: 'All form answers', replyTo: 'reply@example.test' };
    await assert.rejects(() => siteMailer('CONSULTATION').sendMail(mail));
    process.env.MEDIA_NETWORK_N8N_MAIL_URL = 'https://automation.example.test/mail';
    process.env.MEDIA_NETWORK_N8N_SECRET = 'test-secret';
    let deliveries = 0;
    globalThis.fetch = async (url, options) => {
      assert.equal(url, process.env.MEDIA_NETWORK_N8N_MAIL_URL);
      assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer test-secret');
      assert.deepEqual(JSON.parse(String(options?.body)), { ...mail, subject: 'Test subject' });
      deliveries++;
      return Response.json({ delivered: true });
    };
    await siteMailer('CONSULTATION').sendMail(mail);
    await siteMailer('EDGE_BETA').sendMail(mail);
    assert.equal(deliveries, 2);
    globalThis.fetch = async () => Response.json({ delivered: false });
    await assert.rejects(() => siteMailer('EDGE_BETA').sendMail(mail), /automation_delivery_failed/);
    globalThis.fetch = async () => Response.json({ delivered: true }, { status: 503 });
    await assert.rejects(() => siteMailer('CONSULTATION').sendMail(mail), /automation_delivery_failed/);
    process.env.CONSULTATION_SMTP_HOST = 'smtp.example.test';
    assert.throws(() => siteMailer('CONSULTATION'), /configuration_incomplete/);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key]; else process.env[key] = original[key];
    }
  }
});
