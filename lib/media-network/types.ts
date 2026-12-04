/**
 * Core vocabulary for SaaSolution Media Network.
 * Kept free of framework imports so it runs under Node's test runner and in the browser.
 */
export type L = { en: string; es: string };

export const NETWORK_TENANT = 'saasolution';

export const availabilityStatuses = ['available', 'pilot', 'coming_soon', 'temporarily_unavailable', 'planned', 'disabled'] as const;
export type AvailabilityStatus = (typeof availabilityStatuses)[number];

export const statusLabels: Record<AvailabilityStatus, L> = {
  available: { en: 'Available', es: 'Disponible' },
  pilot: { en: 'Pilot programme', es: 'Programa piloto' },
  coming_soon: { en: 'Coming soon', es: 'Próximamente' },
  temporarily_unavailable: { en: 'Temporarily unavailable', es: 'Temporalmente no disponible' },
  planned: { en: 'Planned', es: 'Planificado' },
  disabled: { en: 'Disabled', es: 'Desactivado' },
};

/** What a visitor may do with a channel in each status. Nothing implies live infrastructure unless the admin says so. */
export function channelAction(status: AvailabilityStatus): 'campaign' | 'quotation' | 'interest' | 'none' {
  if (status === 'available' || status === 'pilot') return 'campaign';
  if (status === 'coming_soon') return 'quotation';
  if (status === 'planned' || status === 'temporarily_unavailable') return 'interest';
  return 'none';
}

export const channelKeys = ['websites', 'bus-stops', 'media-columns', 'led-boards', 'hotel-tv', 'shopping-malls', 'restaurants', 'terminals'] as const;
export type ChannelKey = (typeof channelKeys)[number] | `custom-${string}`;

export const industryKeys = ['hotel', 'restaurant', 'shopping-mall', 'transport', 'website', 'municipality', 'property-owner', 'agency', 'local-advertiser'] as const;
export type IndustryKey = (typeof industryKeys)[number];

/** Partner onboarding journeys (a subset of lead segments: those that can supply media). */
export const partnerIndustries = ['hotel', 'restaurant', 'shopping-mall', 'transport', 'website', 'property-owner', 'municipality'] as const;
export type PartnerIndustry = (typeof partnerIndustries)[number];

export const roles = [
  'super_admin', 'network_manager', 'sales_manager', 'campaign_reviewer', 'finance_admin',
  'advertiser', 'agency', 'media_partner', 'location_manager', 'reporting_only',
] as const;
export type Role = (typeof roles)[number];

export const commercialModels = [
  'fixed_campaign', 'daily', 'weekly', 'monthly', 'cpm', 'cost_per_verified_playback',
  'share_of_time', 'revenue_share', 'fixed_placement_rental', 'managed_private_network', 'custom_quotation',
] as const;
export type CommercialModel = (typeof commercialModels)[number];

export const commercialModelLabels: Record<CommercialModel, L> = {
  fixed_campaign: { en: 'Fixed campaign price', es: 'Precio fijo por campaña' },
  daily: { en: 'Daily rate', es: 'Tarifa diaria' },
  weekly: { en: 'Weekly rate', es: 'Tarifa semanal' },
  monthly: { en: 'Monthly rate', es: 'Tarifa mensual' },
  cpm: { en: 'Cost per thousand impressions', es: 'Coste por mil impresiones' },
  cost_per_verified_playback: { en: 'Cost per verified playback', es: 'Coste por reproducción verificada' },
  share_of_time: { en: 'Share-of-time', es: 'Cuota de tiempo' },
  revenue_share: { en: 'Revenue share', es: 'Reparto de ingresos' },
  fixed_placement_rental: { en: 'Fixed placement rental', es: 'Alquiler fijo de espacio' },
  managed_private_network: { en: 'Managed private network', es: 'Red privada gestionada' },
  custom_quotation: { en: 'Custom quotation', es: 'Presupuesto a medida' },
};

export type CampaignStatus =
  | 'draft' | 'submitted' | 'in_review' | 'changes_requested' | 'rejected'
  | 'approved' | 'quoted' | 'accepted' | 'scheduled' | 'active' | 'paused' | 'suspended' | 'expired' | 'cancelled';

export type CreativeScan = 'pending_scan' | 'clean' | 'infected' | 'scan_failed';
export type CreativeReview = 'pending' | 'approved' | 'rejected';

/** Delivery adapters: no assumption that all hardware shares one protocol. */
export const adapterKinds = ['website-tag', 'android-tv-player', 'browser-signage-player', 'led-controller', 'manual-ops'] as const;
export type AdapterKind = (typeof adapterKinds)[number];

/** Three audience/measurement tiers that must never be blended in reporting. */
export type MeasurementKind = 'estimated_audience' | 'measured_impression' | 'verified_playback';
