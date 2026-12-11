import { z } from 'zod';
import { fail, guard, json, readJson } from '@/lib/media-network/http';
import { sendMail, staffInbox } from '@/lib/media-network/mailer';
import { mnLangs } from '@/lib/media-network/routes';

const categories = {
  advertising: 'Advertising enquiry',
  partnership: 'Business partnership',
  general: 'General enquiry',
} as const;

const enquiry = z.object({
  category: z.enum(['advertising', 'partnership', 'general']),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  company: z.string().trim().max(160).optional(),
  message: z.string().trim().min(1).max(4000),
  consent: z.literal(true),
  locale: z.enum(mnLangs),
  website_hp: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const denied = guard(request, { bucket: 'media-enquiries', limit: 8 });
  if (denied) return denied;
  const body = await readJson(request, enquiry, 24 * 1024);
  if (!body.ok) return body.response;
  const data = body.data;
  if (!data.website_hp) {
    try {
      await sendMail({
        to: staffInbox(),
        replyTo: data.email,
        subject: `[SaaSolution Media] ${categories[data.category]}`,
        text: [
          categories[data.category], `Name: ${data.name}`, `Email: ${data.email}`,
          `Company: ${data.company || '—'}`, `Language: ${data.locale}`, '', data.message,
        ].join('\n'),
      });
    } catch { return fail('delivery', 503); }
  }
  return json({ received: true }, 201);
}
