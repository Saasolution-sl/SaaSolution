import { inHourWindows } from './time.ts';
import type { Campaign, Placement } from './records.ts';

/**
 * A website placement may only be requested from, and measured on, the domain registered for its screen. Browsers always send
 * `Origin` on cross-site fetches, so a missing or different origin means "not the registered site": no ad, no count.
 * `www.` is treated as the same site. A placement without a registered domain serves nothing.
 */
export function originAllowed(registeredDomain: string | undefined, origin: string | null): boolean {
  if (!registeredDomain || !origin) return false;
  try {
    const strip = (h: string) => h.toLowerCase().replace(/^www\./, '');
    return strip(new URL(origin).hostname) === strip(registeredDomain);
  } catch { return false; }
}

/** Is `campaign` allowed to be shown on `placement` right now (partner opening hours AND the advertiser's preferred hours)? */
export function withinShowingHours(campaign: Campaign, placement: Placement, at = new Date()): boolean {
  return inHourWindows(at, placement.timeZone, placement.hours) && inHourWindows(at, placement.timeZone, campaign.data.displayHours ?? []);
}

/** CORS headers for a response to an allowed origin. Credentials are never involved (no cookies anywhere in this API). */
export function corsFor(origin: string | null): Record<string, string> {
  return origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '600' } : {};
}
