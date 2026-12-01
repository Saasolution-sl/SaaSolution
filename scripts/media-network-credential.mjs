#!/usr/bin/env node
/**
 * Generates a scoped Media Network API credential.
 *   node scripts/media-network-credential.mjs --role super_admin --name "Jane Doe"
 *   node scripts/media-network-credential.mjs --role media_partner --org org_hotel1 --name "Hotel X"
 * Prints the secret ONCE (give it to the person), the TOTP secret to enrol in an authenticator app, and the JSON entry
 * to add to MEDIA_NETWORK_CREDENTIALS. Only a scrypt hash goes into configuration.
 */
import { randomBytes, scryptSync } from 'node:crypto';

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1];

const roles = ['super_admin', 'network_manager', 'sales_manager', 'campaign_reviewer', 'finance_admin', 'advertiser', 'agency', 'media_partner', 'location_manager', 'reporting_only'];
const staffRoles = ['super_admin', 'network_manager', 'sales_manager', 'campaign_reviewer', 'finance_admin', 'reporting_only'];
const mfaRoles = ['super_admin', 'network_manager', 'sales_manager', 'campaign_reviewer', 'finance_admin'];
const role = args.role;
if (!roles.includes(role)) { console.error(`--role must be one of: ${roles.join(', ')}`); process.exit(1); }
const staff = staffRoles.includes(role);
const org = args.org;
if (!staff && !org) { console.error('Organisation roles need --org <orgId> (the tenant defaults to the same value).'); process.exit(1); }

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(buf) {
  let bits = 0; let value = 0; let out = '';
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  return bits ? out + B32[(value << (5 - bits)) & 31] : out;
}

const id = `${role.slice(0, 4)}-${randomBytes(4).toString('hex')}`;
const secret = randomBytes(32).toString('base64url');
const salt = randomBytes(16).toString('hex');
const entry = { id, name: args.name ?? id, role, tenantId: staff ? 'saasolution' : (args.tenant ?? org), ...(org ? { orgId: org } : {}), keyHash: `scrypt:${salt}:${scryptSync(secret, salt, 32).toString('hex')}` };
if (mfaRoles.includes(role)) entry.totpSecret = base32(randomBytes(20));

console.log(`\nCredential (give to the user ONCE):  Bearer ${id}.${secret}`);
if (entry.totpSecret) console.log(`Authenticator secret (base32): ${entry.totpSecret}\n  otpauth://totp/SaaSolution%20Media%20Network:${id}?secret=${entry.totpSecret}&issuer=SaaSolution%20Media%20Network`);
console.log(`\nAdd this object to the MEDIA_NETWORK_CREDENTIALS JSON array:\n${JSON.stringify(entry, null, 2)}\n`);
