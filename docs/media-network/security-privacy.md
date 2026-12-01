# Security, privacy and compliance

This document describes what the code does. It is not legal advice: have counsel and the data-protection officer confirm the
legal positions marked **confirm** before launch.

## Access control

* **Credentials:** scoped API keys configured out-of-band (`MEDIA_NETWORK_CREDENTIALS`); only a scrypt hash is stored; verification is constant-time and spends comparable time for unknown ids. No second login system or user table was introduced.
* **MFA:** administrative roles (super admin, network manager, sales, reviewer, finance) must present a valid TOTP (RFC 6238, ±30 s) in production; development enforces it only when a TOTP secret is configured.
* **Roles:** super_admin, network_manager, sales_manager, campaign_reviewer, finance_admin, reporting_only (staff, tenant `saasolution`) and advertiser, agency, media_partner, location_manager (organisation, own `orgId` only). Permission matrix in `lib/media-network/rbac.ts`, covered by tests.
* **Tenant isolation:** staff roles are invalid outside the network tenant; organisation roles are invalid inside it and see only records whose `ownerOrgId` matches. Municipal/government platform administrators have **no** role; a credential for another tenant — even named `super_admin` — is refused. Partners cannot read advertisers, prices or other partners (inventory tree and revenue statements are restricted to the partner's own organisation).
* **Sensitive actions** are separated: reviewers cannot see finance; finance cannot approve creatives; only super admin/network manager can approve regulated categories (gambling, political, adult, tobacco/vaping).
* **Audit log:** append-only and hash-chained (`verifyAuditChain`); never stores secrets or free-text personal data; chain status is shown in the console. The SQL migration also makes the table immutable.

## Portals

Identity is a verified email proven by a one-time code (hashed, 15 minutes, 5 attempts, 5 codes per hour, strict per-IP limits); sign-in never
reveals whether an address has an account. Sessions are HMAC-signed, expire after 8 hours and live in an `HttpOnly`, `SameSite=Strict`
(`Secure` in production) cookie scoped to the portal API path; all writes also require a trusted `Origin`. Ownership is checked on every call
(campaigns by verified contact email, partners via the approved application's verified email), so a customer cannot read, accept, pause or
upload against anyone else's campaign, and a partner cannot see or change another partner's placements. The audit log records portal
actions under a hashed, non-reversible subject id, never the address. Limits: there is no server-side session revocation before expiry
(sign-out clears the cookie), and anyone controlling the mailbox controls the account — add stronger factors before exposing payment
or bank details in the portal.

## Players and embed

* A screen's credentials are a bearer token + a per-screen manifest key, delivered in a link's `#fragment` (never sent to a server), shown once, stored hashed on the server. **Re-pairing replaces them and disconnects the old player** — the revocation path for a lost or stolen screen. Anyone holding a screen's token can read that screen's manifest and report plays for it, nothing more.
* The player **verifies the manifest signature** and ignores anything that fails; a tampered or forged manifest cannot extend a lease or add ads. It decides by server time, so a wrong device clock cannot stretch a lease. The browser player ships with a strict CSP (`default-src 'none'`, same-origin connect/img/media only).
* The website embed uses no cookies or storage and only the signed one-time tokens it is given; serve and measurement work **only for the registered domain** (`Origin` check), tokens are purpose-bound (an impression token cannot count a click) and single-use. The `Origin` header proves the site only against a browser; a determined non-browser client can forge it — tokens, rate limits and the fixed registered domain bound the abuse, but impressions are *measured*, not cryptographically *verified*, and are reported as such.

## Input, uploads and media

* Same-origin check on browser writes; per-IP rate limits on every public endpoint; honeypot + minimum fill time on partner forms; request-size caps; zod validation on server and client.
* Uploads: type decided from **file bytes** (PNG/JPEG/WebP/MP4/PDF only; SVG/HTML rejected), size-capped, stored outside the web root under a random key, filename kept only as display text, **ClamAV scan** (fail-closed: unscanned = not approvable, not served by manifests), then checked against the placement-specific spec (size, format, duration, weight).
* Media is served only through HMAC-signed, expiring URLs with `nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and `attachment` for PDFs.
* `MEDIA_NETWORK_SCAN_DEV_BYPASS` exists for local development only and is ignored when `NODE_ENV=production`.

## Privacy by design

* **No behavioural profiling.** Website placements are counted by a signed one-time beacon: no cookies, no IP storage, no user identifiers. Estimated audience, measured impressions/clicks and verified playbacks are different record kinds and are reported separately, never summed or converted.
* **Minimisation:** forms collect only what the workflow needs; the unsubscribe link carries a hash, not the address; the audit log never records addresses.
* **Retention (configurable, defaults — confirm):** unverified drafts/applications 14 days; abandoned drafts 60 days; rejected submissions 180 days; measurement events 400 days; verification codes 2 days; financial records (quotes, invoices) are retained for legal accounting periods and are anonymised, not deleted, on erasure.
* **Data-subject rights:** public request form (`POST /data-requests`) records the request (due within one month); staff verify identity, then export (`privacy/export`) or erase (`privacy/erase`). Erasure removes drafts, applications, interests and leads, anonymises retained financial records, and adds the address's hash to the suppression list.
* **Controller & basis shown at the point of collection:** SaaSolutions SL, Ceuta; pre-contractual measures and consent; AEPD complaint right.

## Advertising and electronic-commerce compliance (Spain / EU)

* Every advertisement is declared sponsored; the advertiser must confirm the label and the website payload carries a visible "Sponsored/Patrocinado" label (Ley 34/2002 LSSI art. 20 — commercial communications must be identifiable). **Confirm** wording with counsel.
* Regulated and restricted categories are first-class: partners allow/restrict categories; reviewers moderate creatives; gambling, political, adult and tobacco/vaping route to manual compliance review. **Confirm** the category policy (e.g. sector rules for alcohol, gambling, health, finance) before opening any channel.
* Public infrastructure (`bus-stops`, `terminals`, `media-columns`, `led-boards`) cannot be set live until owner permission is recorded and regulatory permission is not pending; public-safety messaging must always pre-empt advertising — this is an operating requirement for the players and operations team; it is not enforced by server code.

## Outreach and e-mail marketing

Outreach is never automatic: template → **draft** → reviewer **approves** → authorised person **sends**. The send gate refuses
unless **all** hold: a recorded lawful basis (`opt_in`, `inbound_request` or `existing_customer`; B2B alone is **not** a basis
under LSSI art. 21), address not suppressed, lead not do-not-contact and not phone-only, draft approved, and an unsubscribe link present. Messages identify the sender
(SaaSolutions SL, Ceuta, hello@saasolution.es), are marked commercial, and include `List-Unsubscribe` one-click headers.
Suppression is permanent, case/whitespace-insensitive and survives erasure. Cold e-mail to hotels without consent is therefore
blocked by design; use phone/in-person contact (logged on the lead) or obtain consent first. **Confirm** this reading with counsel.

## Transport and secrets

SMTP uses TLS ≥ 1.2. Secrets live only in environment variables; `.env*` is git-ignored. The signing secret is required in
production (the process refuses to sign without it). Device tokens and draft/resume tokens are stored hashed and shown once.

## Known limits

Rate limiting is per instance (add a WAF/edge limit). JSON-file storage has no row-level security; PostgreSQL has policies on organisation-owned tables, enforced only for a non-owner database role (application code authorises staff in either case).
No SSO for staff. TOTP codes can be replayed within their 30-second window. Creative moderation is manual — there is no automated content classifier.
