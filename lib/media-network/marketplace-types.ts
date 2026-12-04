import type { Campaign, Quote } from './records.ts';
import type { HourWindow } from './time.ts';

export type Tariff = {
  version: string; hourlyMinor: number; currency: string; capacitySeconds: number;
  floorMinor: number; ceilingMinor: number; peakHours: HourWindow[]; peakBps: number;
  demand: { fromBps: number; factorBps: number }[];
  taxBps: number; taxLabel: string; partnerBps: number; policyVersion: string;
  termsVersion: string; approvedImages: string[]; dynamic: boolean;
  blackoutUtc?: { from: string; until: string }[];
  periods?: { label: string; from: string; until: string; factorBps: number }[];
};
export type Slot = {
  at: number; offset: number; reserved: number; factorBps: number; peakBps: number; hourlyMinor: number;
  period?: string; periodBps?: number;
};
export type PackageDefinition = {
  name: {en:string;es:string}; version:string; enabled:boolean; placementIds:string[]; factorBps:number;
};
export type BookingLine = {
  package?: {id:string;version:string;name:PackageDefinition['name'];factorBps:number};
  placementId: string; name: string; screenId: string; partnerId: string; timeZone: string;
  version: string; terms: string; policy: string; taxLabel: string; taxBps: number; partnerBps: number;
  width: number; height: number; slots: Slot[]; subtotal: number; tax: number;
};
export type Booking = {
  id: string; campaignId: string; tenantId: string; ownerOrgId: string; createdAt: string; updatedAt: string;
  status: 'held' | 'pending' | 'confirmed' | 'expired' | 'failed' | 'exception' | 'refunded' | 'disputed';
  expiresAt: string; seconds: number; everyMinutes: number; exclusive: boolean;
  lines: BookingLine[]; fingerprint: string; media: { id: string; sha256: string }[];
  approval?: {
    locale?: import('./routes.ts').Lang;
    by: string; at: string; fingerprint: string; confirmations: string[];
    snapshot?: {
      version: 1; owner: string; campaign: string; quote: string;
      start: string; end: string; totalMinor: number; currency: string;
      previewRenderer: string;
    };
  };
  sessionId?: string; paymentIntent?: string; paidMinor?: number; refundedMinor?: number;
  sessionCreatedAt?: number; receipt?: string;
};
export type AutomationEvent = {
  id: string; tenantId: string; createdAt: string; updatedAt: string; topic: string; subject: string;
  state: 'ready' | 'sent' | 'dead'; attempts: number; nextAt: string;
};
export type LedgerEntry = {
  id: string; tenantId: string; createdAt: string; updatedAt: string; partnerId: string;
  quoteId: string; placementId: string; currency: string; amount: number; kind: 'pending' | 'earned' | 'adjustment';
};
export type BookingInput = { placementIds: string[]; seconds: number; everyMinutes: number; exclusive: boolean; packageId?:string };
export type LockedOffer = { booking: Booking; quote: Quote; campaign: Campaign };

