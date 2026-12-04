import type {
  AdapterKind, AvailabilityStatus, CampaignStatus, ChannelKey, CommercialModel, CreativeReview, CreativeScan, Role,
} from './types.ts';
import type { HourWindow } from './time.ts';
import type { PlacementSpec } from './catalog.ts';
import type { AutomationEvent, Booking, LedgerEntry, Tariff } from './marketplace-types.ts';

type Base = { id: string; tenantId: string; createdAt: string; updatedAt: string; demo?: boolean };

export type ChannelConfig = Base & { channelKey: ChannelKey; status: AvailabilityStatus; note?: string; changedBy?: string;
  definition?: {name:{en:string;es:string};template:(typeof import('./types.ts').channelKeys)[number];spec:PlacementSpec} };

/** Network → Country → City → Partner → Location → Screen/website → Placement. */
export type PartnerOrg = Base & { name: string; industry: string; country: string; cities: string[]; status: 'applicant' | 'onboarding' | 'active' | 'paused' | 'offboarded'; applicationId?: string; contractRef?: string };
export type Location = Base & { partnerId: string; name: string; country: string; city: string; status: AvailabilityStatus; ownerPermission: boolean; regulatoryPermission: 'not_required' | 'pending' | 'granted'; permitRef?: string; timeZone: string };
export type Screen = Base & { locationId: string; kind: 'screen' | 'website'; name: string; adapter: AdapterKind; status: AvailabilityStatus; width?: number; height?: number; deviceTokenHash?: string; lastSeenAt?: string; domain?: string };
export type Placement = Base & {
  screenId: string; locationId: string; channelKey: ChannelKey; name: string; status: AvailabilityStatus;
  spec?: PlacementSpec;
  /** Share-of-time capacity: how many advertisers may rotate in one loop. */
  maxConcurrentCampaigns: number;
  loopSeconds: number;
  hours: HourWindow[];
  timeZone: string;
  allowedCategories: string[];
  restrictedCategories: string[];
  /** What this placement's hardware can actually prove. */
  measurement: { proofOfPlay: boolean; impressions: boolean; clicks: boolean };
  /** Audience estimate per week — an ESTIMATE, never reported as measured. */
  estimatedWeeklyAudience?: number;
  /** The partner paused this placement from the portal (their own control, independent of network status). */
  partnerHold?: boolean;
  marketplaceTariff?: Tariff;
};
export type RateCard = Base & { placementId?: string; channelKey?: ChannelKey; model: CommercialModel; currency: string; amountCents: number; label?: string; partnerSharePct?: number };

export type CampaignData = {
  company: { name: string; registrationNumber?: string; vatNumber?: string; country: string };
  contact: { name: string; email: string; phone: string; website?: string };
  industry: string;
  category: string;
  campaignName: string;
  objective: string;
  channels: ChannelKey[];
  country: string; city: string; preferredLocations?: string;
  audience?: string;
  startLocal: string; endLocal: string; timeZone: string;
  displayHours: HourWindow[];
  frequency: 'low' | 'standard' | 'high' | 'exclusive';
  budget?: number; currency: string;
  destinationUrl?: string;
  instructions?: string;
  designAssistance: boolean;
  sponsoredDisclosure: boolean;
};
export type Campaign = Base & {
  ownerOrgId: string; status: CampaignStatus; kind?: 'booking_request' | 'quotation_request';
  draftTokenHash: string; resumeEmail: string; emailVerified: boolean;
  data: Partial<CampaignData>;
  creativeIds: string[];
  startUtc?: string; endUtc?: string;
  placementIds: string[];
  priority: number;
  quoteId?: string; quoteAccepted: boolean; paymentVerified: boolean;
  reviewNotes?: string; submittedAt?: string; suspendedReason?: string;
  /** Last time the sweep applied a state change; keeps sweeps idempotent and auditable. */
  lifecycleAt?: string;
  /** The advertiser paused it from the portal: the scheduler must not resume it automatically. */
  pausedByAdvertiser?: boolean;
};
export type Creative = Base & {
  campaignId: string; ownerOrgId: string; filename: string; mime: string; bytes: number; sha256: string; storageKey: string;
  width?: number; height?: number; durationSec?: number;
  scan: CreativeScan; review: CreativeReview; issues: string[]; reviewNotes?: string; scanAttempts: number;
};
export type PartnerApplication = Base & { industry: string; emailVerified: boolean; contactEmail: string; status: 'pending_verification' | 'submitted' | 'in_review' | 'approved' | 'rejected'; data: Record<string, unknown>; fileIds: string[]; demoBookedAt?: string; resumeTokenHash: string };
export type Interest = Base & { channelKey: ChannelKey; email: string; name?: string; company?: string; consent: true; locale: string };

export type Quote = Base & { campaignId: string; ownerOrgId: string; status: 'draft' | 'sent' | 'accepted' | 'declined' | 'expired'; currency: string; lines: { placementId?: string; description: string; model: CommercialModel; quantity: number; unitCents: number; totalCents: number }[]; totalCents: number; validUntil?: string; note?: string };
export type Invoice = Base & { quoteId: string; campaignId: string; ownerOrgId: string; status: 'draft' | 'issued' | 'paid' | 'void'; totalCents: number; currency: string; paymentVerifiedBy?: string; paymentVerifiedAt?: string; reference?: string };

export type Lead = Base & {
  segment: string; organisation: string; contactName?: string; email?: string; phone?: string; city?: string;
  source: string; owner?: string; status: 'new' | 'contacted' | 'in_discussion' | 'partner' | 'declined' | 'do_not_contact';
  language: 'en' | 'es';
  /** Lawful basis for electronic marketing under LSSI art. 21. */
  contactPermission: 'none' | 'opt_in' | 'existing_customer' | 'inbound_request';
  channelPreference: 'email' | 'phone' | 'any';
  followUpAt?: string;
  notes: { at: string; by: string; text: string }[];
};
export type Suppression = Base & { emailHash: string; reason: 'unsubscribed' | 'complaint' | 'bounce' | 'erasure' | 'manual' };
export type Outreach = Base & { leadId: string; templateKey: string; language: 'en' | 'es'; subject: string; body: string; status: 'draft' | 'approved' | 'sent' | 'blocked'; blockedReason?: string; approvedBy?: string; sentAt?: string };

export type Verification = Base & { subjectKind: 'campaign' | 'partner' | 'portal'; subjectId: string; email: string; codeHash: string; expiresAt: string; attempts: number; consumed: boolean };
export type MediaEvent = Base & { kind: 'verified_playback' | 'measured_impression' | 'click'; placementId: string; campaignId: string; creativeId?: string; at: string; deviceId?: string; bookingSlot?: string; endedAt?: string; mediaHash?: string };
export type DataRequest = Base & { kind: 'access' | 'erasure' | 'rectification'; email: string; status: 'open' | 'in_progress' | 'completed' | 'rejected'; dueBy: string; note?: string };
export type AuditEntry = Base & { seq: number; at: string; actor: string; role: Role | 'public' | 'system' | 'device'; action: string; target?: string; detail?: Record<string, unknown>; prevHash: string; hash: string };
/** Revocation list consulted by device manifests so offline players drop revoked ads at lease end. */
export type Revocation = Base & { campaignId: string; reason: string; at: string };

export type Collections = {
  packages: Base & {definition:import('./marketplace-types.ts').PackageDefinition};
  observations: Base & {placementId:string;measurement:import('zod').infer<typeof import('./marketplace-admin.ts').observationSchema>};
  bookings: Booking; automation: AutomationEvent; ledger: LedgerEntry;
  channelConfig: ChannelConfig; partners: PartnerOrg; locations: Location; screens: Screen; placements: Placement;
  rateCards: RateCard; campaigns: Campaign; creatives: Creative; applications: PartnerApplication; interests: Interest;
  quotes: Quote; invoices: Invoice; leads: Lead; suppression: Suppression; outreach: Outreach;
  verifications: Verification; events: MediaEvent; dataRequests: DataRequest; audit: AuditEntry; revocations: Revocation;
};
export type CollectionName = keyof Collections;
