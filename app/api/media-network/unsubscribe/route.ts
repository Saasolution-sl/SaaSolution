import { audit } from '@/lib/media-network/audit';
import { emailHash } from '@/lib/media-network/outreach';
import { newId, verifyToken } from '@/lib/media-network/security';
import { base, transaction } from '@/lib/media-network/store';
import { NETWORK_TENANT } from '@/lib/media-network/types';

export const runtime = 'nodejs';

/**
 * Unsubscribe from SaaSolution outreach. The link carries only the hash of the address plus a signature, so no
 * email address appears in URLs or logs. GET shows a confirmation (so mail scanners that prefetch links cannot
 * unsubscribe anyone by accident); POST performs it and also serves RFC 8058 one-click unsubscribe.
 */
const valid = (h: string, t: string) => /^[a-f0-9]{64}$/.test(h) && verifyToken('unsubscribe', h, t);
const html = (body: string, status = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>SaaSolution</title><body style="font:17px/1.6 system-ui;max-width:34rem;margin:12vh auto;padding:0 1.2rem">${body}</body>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" } });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const h = q.get('h') ?? '';
  const t = q.get('t') ?? '';
  if (!valid(h, t)) return html('<p>This link is not valid or has expired. Write to hello@saasolution.es and we will remove you.<br>Este enlace no es válido. Escriba a hello@saasolution.es y le daremos de baja.</p>', 400);
  return html(`<h1>Unsubscribe · Darse de baja</h1><form method="post"><input type="hidden" name="h" value="${h}"><input type="hidden" name="t" value="${t.replace(/[^\w.\-]/g, '')}"><button style="font:inherit;padding:.7rem 1.4rem">Confirm · Confirmar</button></form><p style="font-size:14px;color:#555">SaaSolutions SL, Ceuta, Spain.</p>`);
}

export async function POST(request: Request) {
  let h = '';
  let t = '';
  const type = request.headers.get('content-type') ?? '';
  const q = new URL(request.url).searchParams;
  if (type.includes('application/x-www-form-urlencoded')) {
    const form = await request.formData().catch(() => null);
    h = String(form?.get('h') ?? q.get('h') ?? '');
    t = String(form?.get('t') ?? q.get('t') ?? '');
  } else { h = q.get('h') ?? ''; t = q.get('t') ?? ''; }
  if (!valid(h, t)) return html('<p>Invalid link · Enlace no válido.</p>', 400);
  await transaction((tx) => {
    if (!tx.list('suppression', (s) => s.emailHash === h).length) {
      tx.put('suppression', { ...base(NETWORK_TENANT, newId('sup')), emailHash: h, reason: 'unsubscribed' });
      audit(tx, { id: 'public', role: 'public' }, 'outreach.unsubscribed');
    }
    for (const lead of tx.list('leads')) {
      // Mark matching leads do-not-contact (compare by hash; leads hold the plain address).
      if (lead.email && emailHash(lead.email) === h) tx.put('leads', { ...lead, status: 'do_not_contact' });
    }
  });
  return html('<h1>Done · Hecho</h1><p>You will not receive further messages from us. · No recibirá más mensajes nuestros.</p>');
}
