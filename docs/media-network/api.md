# Media Network API

Base path `/api/media-network`. JSON in/out. All responses are `Cache-Control: no-store` and
`X-Content-Type-Options: nosniff`. Errors are `{ "error": "<code>" }` (+ `fields` for validation, field → code).

Authentication classes:

* **Public (browser):** same-origin only (`Origin` must be saasolution.es, the request host over HTTPS, or localhost in development), per-IP rate limits, honeypots where relevant. Drafts and applications are held by a random token sent as `x-draft-token` (stored hashed).
* **Admin:** `Authorization: Bearer <id>.<secret>`; administrative roles also `X-MFA-Code: <TOTP>`. Scoped by role and tenant (see `security-privacy.md`).
* **Job:** `Authorization: Bearer $MEDIA_NETWORK_JOB_SECRET`.
* **Device:** `Authorization: Bearer <device token>` (per screen).

## Public

| Method & path | Purpose |
|---|---|
| `GET /channels` | live status of each channel (cacheable 30 s) |
| `POST /campaigns` `{email, data}` | create a saved draft → `{id, draftToken}` |
| `GET /campaigns/:id` | read own draft (`x-draft-token`) |
| `PUT /campaigns/:id` `{data}` | save draft (only while `draft`) |
| `POST /campaigns/:id/verify` `{action:"send"}` / `{action:"confirm", code}` | e-mail a 6-digit code (15 min, 5 tries) / confirm it |
| `POST /campaigns/:id/uploads` (multipart `file`) · `DELETE …?creativeId=` | upload/remove a creative; type from bytes, size-limited, scanned, checked against channel specs |
| `POST /campaigns/:id/submit` | submit for review → `{reference, kind: booking_request \| quotation_request, reasons, manualReview}` |
| `GET /media/:id?sig=` | signed, expiring media URL (sandboxed CSP) |
| `POST /partners` | partner application (+ sends verification code) → `{id, resumeToken}` |
| `POST /partners/:id/verify` `{code}` · `POST /partners/:id/uploads` | verify e-mail; photos/PDF |
| `POST /interest` `{channel, email, consent:true, …}` | register interest in a channel that is not open |
| `POST /data-requests` `{kind, email}` | record a GDPR access/erasure/rectification request |
| `GET/POST /unsubscribe?h=&t=` | signed unsubscribe (GET confirms, POST performs; RFC 8058 one-click) |
| `GET /web/serve?placement=` · `POST /web/event` | website ad delivery and signed impression/click beacons |

Draft/creative problems return stable codes: `unverified`, `validation`, `no_creative`, `bad_creative`, `channel_closed`,
`killed`, `not_editable`, `type`, `tooLarge`, `infected`, `rateLimit`.

## Portal (`/portal/…`, cookie session `mn_portal`)

| Method & path | Purpose |
|---|---|
| `POST /portal/login` `{email, locale}` | e-mails a code **if** the address has an account; always answers `{sent:true}` |
| `POST /portal/verify` `{email, code}` | on success sets the session cookie (HttpOnly, SameSite=Strict, 8 h) |
| `POST /portal/logout` · `GET /portal/me` | end session · who am I (advertiser? which partners?) |
| `GET /portal/campaigns` · `GET /portal/campaigns/:id` | the caller's own campaigns (404 for anyone else's) |
| `POST /portal/campaigns/:id/{quote/accept, quote/decline, pause, resume, resubmit}` | advertiser actions (409 when not allowed in the current state) |
| `POST /portal/campaigns/:id/uploads` · `DELETE …?creativeId=` | add / remove a creative (approved creatives cannot be removed) |
| `GET /portal/partner/:partnerId` | own placements, devices, 30-day statement |
| `PATCH /portal/partner/:partnerId/placements/:id` `{allowedCategories?, restrictedCategories?, hold?}` | content policy and pause |

All state-changing calls require a trusted `Origin`. Staff side: `POST /admin/campaigns/:id/quote/send` publishes the draft quotation to the portal.

## Devices and jobs

| Method & path | Purpose |
|---|---|
| `GET /devices/manifest` | signed manifest `{manifest:{items, revoked, leaseExpiresAt, rule}, signature}` |
| `POST /devices/events` `{plays:[{placementId, campaignId, creativeId?, at}]}` | proof-of-play; only plays from this screen's own placements, inside the campaign window, are accepted |
| `POST /jobs/sweep` | scan + lifecycle + retention + device-health alerts (idempotent) |

## Admin (`/admin/…`, permission in brackets)

`GET me` · `GET channels` · `PUT channels/:key {status,note}` (channels:write) · `GET campaigns` · `GET campaigns/:id`
(campaigns:read; organisation roles see only their own) · `POST campaigns/:id/review {decision: approve|request_changes|reject}`
(campaigns:review; sensitive categories need super_admin/network_manager) · `POST campaigns/:id/placements` ·
`POST campaigns/:id/quote` (pricing:write) · `POST campaigns/:id/accept-quote` · `POST campaigns/:id/verify-payment`
(finance:write) · `POST campaigns/:id/suspend` / `reinstate` (campaigns:suspend) · `POST creatives/:id/moderate`
(creatives:moderate; approval requires a `clean` scan) · `GET partners/applications` ·
`POST partners/applications/:id/review` (partners:review) · `GET inventory/tree` · `POST inventory/{partners|locations|screens|placements}` ·
`PATCH inventory/:kind/:id` · `POST inventory/screens/:id/credentials` (inventory:write; token shown once) · `GET/POST rate-cards`
(pricing) · `GET statements/:partnerId?from&to` (finance:read) · `GET/POST leads` · `PATCH leads/:id` · `POST leads/:id/notes` ·
`POST leads/:id/outreach` (draft only) · `GET outreach` · `POST outreach/:id/approve` (outreach:approve) ·
`POST outreach/:id/send` (outreach:send; runs the compliance gate) · `GET/POST suppression` · `GET reports/summary` ·
`GET audit` (with chain verification) · `GET privacy/requests` · `POST privacy/{export|erase|retention}` ·
`POST privacy/requests/:id/complete` · `POST demo/seed` (non-production unless `MEDIA_NETWORK_ALLOW_DEMO=1`).

## Website embed and players

See [`players.md`](players.md) for the browser player, Android TV app and `/embed/v1.js`. API behaviour they rely on:

* `GET /web/serve?placement=` and `POST /web/event` are CORS-enabled **only for the placement's registered domain** (`Origin` must match `screens.domain`, `www.`-insensitive); anything else is `403 origin`. `OPTIONS` preflights are answered. The event body may be sent as `text/plain` (JSON) to avoid a preflight.
* `/web/serve` additionally applies placement status/permissions, the partner's category policy, the placement's opening hours and the advertiser's preferred hours.
* `GET /media/:id?sig=` is `Cross-Origin-Resource-Policy: cross-origin` (a signed, expiring capability URL), so partner sites can display it.
* Manifest items now carry `slotSeconds` (how long a still stays up) and the manifest carries `syncSeconds`.
