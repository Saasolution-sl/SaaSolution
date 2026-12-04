import { mnLangs } from './routes.ts';
import { z } from 'zod';
import { channelKeys, industryKeys, partnerIndustries } from './types.ts';
import { adCategories, industryOptions } from './catalog.ts';
import { isValidTimeZone } from './time.ts';

/** Validation messages are stable CODES, mapped to localised text in the UI. */
const text = (max = 200, min = 1) => z.string().trim().min(min, 'required').max(max, 'tooLong');
const optionalText = (max = 200) => z.string().trim().max(max, 'tooLong').optional().or(z.literal('').transform(() => undefined));
const url = z.string().trim().max(500, 'tooLong').refine((v) => { try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } }, 'url');
const optionalUrl = url.optional().or(z.literal('').transform(() => undefined));
const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'datetime');
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'time');
const hourWindow = z.object({ start: hhmm, end: hhmm, days: z.array(z.number().int().min(0).max(6)).max(7).optional() });
const phone = z.string().trim().min(6, 'phone').max(30, 'phone').regex(/^[+\d][\d\s().-]*$/, 'phone');
export const channelIdSchema=z.union([z.enum(channelKeys),z.templateLiteral(['custom-',z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/)])]);

export const campaignSchema = z.object({
  company: z.object({
    name: text(150, 2),
    registrationNumber: optionalText(60),
    vatNumber: optionalText(40),
    country: text(80, 2),
  }),
  contact: z.object({ name: text(100, 2), email: z.email('email').max(254, 'tooLong'), phone, website: optionalUrl }),
  industry: z.enum(industryOptions, { error: 'required' }),
  category: z.enum(adCategories, { error: 'required' }),
  campaignName: text(120, 2),
  objective: text(600, 5),
  channels: z.array(channelIdSchema).min(1, 'channels').max(32),
  country: text(80, 2),
  city: text(80, 2),
  preferredLocations: optionalText(500),
  audience: optionalText(500),
  startLocal: localDateTime,
  endLocal: localDateTime,
  timeZone: z.string().refine(isValidTimeZone, 'timezone'),
  displayHours: z.array(hourWindow).max(7).default([]),
  frequency: z.enum(['low', 'standard', 'high', 'exclusive']),
  budget: z.number().nonnegative().max(10_000_000).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/, 'currency'),
  destinationUrl: optionalUrl,
  instructions: optionalText(2000),
  designAssistance: z.boolean(),
  sponsoredDisclosure: z.literal(true, { error: 'disclosure' }),
  privacyAccepted: z.literal(true, { error: 'consent' }),
}).superRefine((v, ctx) => {
  if (v.endLocal <= v.startLocal) ctx.addIssue({ code: 'custom', path: ['endLocal'], message: 'endBeforeStart' });
});
export type CampaignInput = z.infer<typeof campaignSchema>;

/** Drafts may be saved incomplete; only the email is needed to create one. */
export const draftSchema = z.object({ email: z.email('email').max(254, 'tooLong'), data: z.record(z.string(), z.unknown()).default({}) });

export const partnerSchema = z.object({
  locale: z.enum(mnLangs).optional(),
  industry: z.enum(partnerIndustries, { error: 'required' }),
  company: text(150, 2),
  registrationNumber: optionalText(60),
  contactName: text(100, 2),
  email: z.email('email').max(254, 'tooLong'),
  phone,
  website: optionalUrl,
  propertyType: text(100, 2),
  countries: text(150, 2),
  cities: text(200, 2),
  locationCount: z.number().int().min(1).max(10_000),
  screenCount: z.number().int().min(0).max(100_000),
  existingHardware: optionalText(1000),
  screenSizes: optionalText(300),
  resolution: optionalText(100),
  mediaFormats: z.array(z.enum(['image', 'video', 'html5', 'web-banner'])).default([]),
  operatingHours: optionalText(300),
  connectivity: z.enum(['fibre', 'broadband', 'mobile', 'limited', 'unknown'], { error: 'required' }),
  visitorVolume: optionalText(200),
  signageSoftware: optionalText(300),
  permittedCategories: z.array(z.enum(adCategories)).default([]),
  restrictedCategories: z.array(z.enum(adCategories)).default([]),
  commercialModel: z.enum(['revenue_share', 'fixed_placement_rental', 'fixed_fee', 'managed_private_network', 'to_discuss'], { error: 'required' }),
  hotel: z.object({
    rooms: z.number().int().min(1).max(100_000).optional(),
    tvModels: optionalText(300),
    tvOperatingSystems: optionalText(200),
    iptv: optionalText(300),
    hospitalityTvInterest: z.enum(['yes', 'maybe', 'no']).optional(),
  }).optional(),
  notes: optionalText(2000),
  privacyAccepted: z.literal(true, { error: 'consent' }),
  website_hp: z.string().max(200).optional(),
  startedAt: z.number().int(),
});
export type PartnerInput = z.infer<typeof partnerSchema>;

export const interestSchema = z.object({
  channel: z.enum(channelKeys, { error: 'required' }),
  email: z.email('email').max(254, 'tooLong'),
  name: optionalText(100),
  company: optionalText(150),
  locale: z.enum(mnLangs).default('en'),
  consent: z.literal(true, { error: 'consent' }),
  website_hp: z.string().max(200).optional(),
});

export const leadSchema = z.object({
  segment: z.enum(industryKeys),
  organisation: text(150, 2),
  contactName: optionalText(100),
  email: z.email('email').max(254).optional().or(z.literal('').transform(() => undefined)),
  phone: optionalText(40),
  city: optionalText(80),
  source: text(100),
  owner: optionalText(100),
  status: z.enum(['new', 'contacted', 'in_discussion', 'partner', 'declined', 'do_not_contact']).default('new'),
  language: z.enum(['en', 'es']).default('es'),
  contactPermission: z.enum(['none', 'opt_in', 'existing_customer', 'inbound_request']).default('none'),
  channelPreference: z.enum(['email', 'phone', 'any']).default('any'),
  followUpAt: z.string().datetime().optional(),
});

export type FieldCode = 'required' | 'tooLong' | 'email' | 'url' | 'datetime' | 'time' | 'phone' | 'timezone' | 'currency' | 'channels' | 'consent' | 'disclosure' | 'endBeforeStart';
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    out[key] ??= ['required', 'tooLong', 'email', 'url', 'datetime', 'time', 'phone', 'timezone', 'currency', 'channels', 'consent', 'disclosure', 'endBeforeStart'].includes(issue.message) ? issue.message : 'required';
  }
  return out;
}
