import { NETWORK_TENANT, type Role } from './types.ts';

/**
 * Role-based access control with hard tenant boundaries.
 *
 * Tenant model:
 *  - `saasolution` is the network operator tenant. Only SaaSolution staff roles live there.
 *  - Every advertiser, agency, partner and location manager belongs to their own organisation tenant
 *    and can only ever see records of that organisation (matching `orgId`).
 *  - There is deliberately NO role for government/municipal platform administrators: a credential
 *    from another platform has no role here and is denied everything. Municipal bodies that take part
 *    as media partners get the `media_partner` role for their own organisation only.
 */
export type Permission =
  | 'channels:write' | 'inventory:read' | 'inventory:write'
  | 'campaigns:read' | 'campaigns:review' | 'campaigns:suspend' | 'campaigns:manage'
  | 'creatives:moderate'
  | 'partners:read' | 'partners:review'
  | 'leads:read' | 'leads:write' | 'outreach:approve' | 'outreach:send'
  | 'pricing:read' | 'pricing:write' | 'finance:read' | 'finance:write'
  | 'reports:read' | 'audit:read' | 'privacy:manage' | 'credentials:manage' | 'jobs:run' | 'demo:seed';

const staff = {
  super_admin: ['channels:write', 'inventory:read', 'inventory:write', 'campaigns:read', 'campaigns:review', 'campaigns:suspend', 'campaigns:manage', 'creatives:moderate', 'partners:read', 'partners:review', 'leads:read', 'leads:write', 'outreach:approve', 'outreach:send', 'pricing:read', 'pricing:write', 'finance:read', 'finance:write', 'reports:read', 'audit:read', 'privacy:manage', 'credentials:manage', 'jobs:run', 'demo:seed'],
  network_manager: ['channels:write', 'inventory:read', 'inventory:write', 'campaigns:read', 'campaigns:review', 'campaigns:suspend', 'campaigns:manage', 'creatives:moderate', 'partners:read', 'partners:review', 'pricing:read', 'reports:read', 'audit:read', 'jobs:run'],
  sales_manager: ['inventory:read', 'campaigns:read', 'partners:read', 'leads:read', 'leads:write', 'outreach:approve', 'outreach:send', 'pricing:read', 'pricing:write', 'reports:read'],
  campaign_reviewer: ['inventory:read', 'campaigns:read', 'campaigns:review', 'creatives:moderate', 'partners:read'],
  finance_admin: ['campaigns:read', 'partners:read', 'pricing:read', 'finance:read', 'finance:write', 'reports:read', 'audit:read'],
  reporting_only: ['campaigns:read', 'reports:read'],
} satisfies Partial<Record<Role, Permission[]>>;

/** Organisation roles: scoped to their own `orgId`, never network-wide. */
const organisation = {
  advertiser: ['campaigns:read', 'reports:read'],
  agency: ['campaigns:read', 'reports:read'],
  media_partner: ['inventory:read', 'reports:read', 'finance:read'],
  location_manager: ['inventory:read', 'reports:read'],
} satisfies Partial<Record<Role, Permission[]>>;

export const staffRoles = Object.keys(staff) as Role[];
/** Administrative roles that must present a second factor in production. */
export const mfaRoles: Role[] = ['super_admin', 'network_manager', 'finance_admin', 'sales_manager', 'campaign_reviewer'];

export type Principal = { id: string; name: string; role: Role; tenantId: string; orgId?: string };

export function permissionsFor(role: Role): Permission[] {
  return [...((staff as Record<string, Permission[]>)[role] ?? (organisation as Record<string, Permission[]>)[role] ?? [])];
}

/** A staff role is only valid inside the network tenant; an organisation role only inside its own org. */
export function isValidPrincipal(p: Principal): boolean {
  if (role_is_staff(p.role)) return p.tenantId === NETWORK_TENANT;
  if (p.role in organisation) return p.tenantId !== NETWORK_TENANT && Boolean(p.orgId);
  return false;
}
const role_is_staff = (r: Role) => r in staff;

export function can(p: Principal, permission: Permission): boolean {
  return isValidPrincipal(p) && permissionsFor(p.role).includes(permission);
}

/**
 * Can this principal act on a record owned by `ownerOrgId` within `tenantId`?
 * Staff act network-wide inside the network tenant. Organisation users only on their own org.
 */
export function canAccessRecord(p: Principal, permission: Permission, record: { tenantId: string; ownerOrgId?: string }): boolean {
  if (!can(p, permission)) return false;
  if (record.tenantId !== NETWORK_TENANT) return false;
  if (role_is_staff(p.role)) return true;
  return Boolean(p.orgId) && p.orgId === record.ownerOrgId;
}
