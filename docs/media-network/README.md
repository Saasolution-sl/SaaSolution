# SaaSolution Media Network — architecture and integration

Owned and operated by SaaSolutions SL. Independent of Ceuta Contigo and any other government or municipal platform:
there is no shared login, database, credential or role between them.

## What exists in this repository

| Area | Where |
|---|---|
| Public pages and customer portal | English uses `/media-network`. Spanish, Dutch, Arabic, Portuguese, French and German use `/{locale}/media-network` with the same page slugs. |
| Domain logic (framework-free, unit-tested) | `lib/media-network/*` |
| HTTP API | `app/api/media-network/*` (see `api.md`) |
| Admin console (not indexed) | `/media-network/admin` → `components/media-network/admin-console.tsx` |
| PostgreSQL schema + adapter | `db/migrations/*.sql`, `lib/media-network/store-postgres.ts`, `scripts/media-network-migrate.mjs`, `scripts/media-network-import-json.mjs` |
| Credential generator | `scripts/media-network-credential.mjs` |

## Marketplace languages

The language menu keeps the current page, query string and fragment. Arabic uses right-to-left layout. The application stores the chosen checkout language with the first approval so a retry uses the same Stripe parameters and portal return URL. Stripe handles the language of its hosted page automatically for Arabic.

The five additional UI catalogs live in `lib/media-network/locales`. They were generated from authored interface copy using local translation models, with edits to navigation, booking and verification copy. They still need native-speaker review before public release. To rebuild with the installed Argos models, run `python scripts/generate-marketplace-translations.py`. Existing entries are retained so editorial corrections survive regeneration. Run `node --env-file=.env.local scripts/media-marketplace-languages.mjs` against local staging to exercise all seven routes.

## Inventory management in the console

Admin console → **Inventory**: a tree (Network → Country → City → Partner → Location → Screen/website → Placement) with a create/edit panel for every level.

* **Safe by default.** New partners are *onboarding*; locations and placements are *planned*, with **no permission recorded**. Nothing can take a campaign until owner permission, (for public assets) regulatory permission, the status of the location, screen/website and placement, and the channel itself all allow it.
* **"Why can't this go live?"** Every placement shows the exact blockers (channel not open, status, missing/pending permission…), or "Ready: this placement can take campaigns."
* **Consistency is enforced on the server**, with field-level messages: a website needs a valid registered domain (bare host, normalised to lower case) and the website tag; a physical screen must not have either; the Websites channel needs a website screen and vice-versa; screens can claim proof-of-play only, websites impressions/clicks only; a category cannot be both allowed and restricted; hours, time zones and capacities are validated; tenant and status cannot be forced from a form.
* **Retire or delete.** Records with dependants (locations, screens, placements, campaigns that used a placement, measurement history, rate cards) cannot be deleted — the console says what blocks it and suggests setting the status to *disabled*. Deletion is audited.
* **Rate cards** (model, amount, currency, partner share %) are created, edited and deleted per placement. They are the only place prices and shares live.
* **Pairing and embed:** player screens get a **Pair screen** button (QR + link, credentials shown once; re-pairing replaces them); website placements show the copy-paste embed code.
* Every create/edit/delete is audited by action and field names only — never free text.

## Customer portals (advertisers and media partners)

`/media-network/portal` and `/es/media-network/portal` (not indexed, not in the sitemap).

**Sign-in:** no passwords and no new user table. A person signs in with an email address that already verified a campaign request
(advertiser) or an application that staff approved into a partner organisation (partner), by entering a one-time 6-digit code
(15 minutes, 5 tries, 5 codes/hour). The session is a signed, 8-hour, `HttpOnly`, `SameSite=Strict` cookie. Sign-in answers identically
for unknown addresses (no account enumeration). Every call re-derives what that email may see; nothing is trusted from the client.

**Advertisers** see only campaigns whose verified contact email matches theirs: status and a plain-language "what happens next";
the reviewer's note when changes are requested; the quotation **only after staff send it** (`Admin → Send quote to advertiser`),
which they can accept or decline themselves (acceptance issues the invoice; payment is still verified by staff — nothing is charged
online); pause/resume (the scheduler never resumes an advertiser pause, and a staff suspension cannot be undone by the advertiser);
resubmit after a change request; add/remove creatives (new ones go through the same scan, spec check and moderation); and results with
the three measurement tiers kept separate (a tier is shown as "not measured on this channel" when no placement can produce it).
Advertisers never see partner names, other customers, internal notes or reasons, or any price except their own quotation.

**Partners** see only their own organisation: placements with their own revenue-share % and model (not the advertiser price list), live
campaign counts (no advertiser identity), device health, and a 30-day statement (no campaign identity) with estimated audience,
measured impressions and verified playbacks as separate figures. They control **content policy** per placement — per category
*Any / Only (allow-list) / Never* — and can **pause a placement**. Both are enforced: submissions are only offered placements whose
policy accepts the category, activation is blocked otherwise, and the next sweep pauses live campaigns that no longer fit (nothing is deleted).

Staff are told by email when something needs them, advertisers get a short bilingual "something changed, see your portal" email after
a review decision or a sent quotation (best effort; the portal always shows the true state). Agencies and location managers use
the same email identity as the advertiser/partner respectively; separate agency/multi-user accounts are not modelled yet.

## Storage

Domain code only calls `transaction()`/`read()` (`lib/media-network/store.ts`). Two adapters implement it:

* **PostgreSQL** (set `MEDIA_NETWORK_DATABASE_URL`) — for production, serverless and multi-instance hosting. Uploaded files go to a
  `blobs` table, so no local disk is needed. Each transaction takes a **transaction-scoped advisory lock** (writers are serialised
  across every app instance), loads a consistent snapshot, runs the callback, and writes back only the changed rows in the same SQL
  transaction; reads run in a `REPEATABLE READ, READ ONLY` transaction. Any error rolls back. Columns are mapped by introspecting the
  live schema, and a field with no column is an error, never silently dropped data. The `audit` table rejects UPDATE/DELETE via a trigger.
  Row-level security policies exist for organisation-owned tables; the application sets `app.org_id = ''` (staff context) per
  transaction, so connect as a **non-owner** role if you want the database to enforce them (table owners bypass RLS).
* **JSON file** (default, no infrastructure) — one document plus an `uploads/` folder on a persistent single-writer disk.

Known trade-off of the PostgreSQL adapter: every transaction reads whole tables. That is fine for the early phases (thousands of rows)
and keeps both adapters behaviourally identical (the same test suite runs on both); replace hot paths with targeted queries when a
table outgrows it. `pg` is loaded by Node at runtime rather than bundled, so it must be present in `node_modules` where the app runs
(a "standalone" output needs it copied).

## Pages

`/media-network`, `/advertise`, `/partners`, and one page per channel: `websites`, `bus-stops`, `media-columns`,
`led-boards`, `hotel-tv`, `shopping-malls`, `restaurants`, `terminals`. Spanish lives under `/es/media-network/…` with the
same slugs. Each has a canonical URL, `hreflang` (en, es, x-default), Open Graph/Twitter metadata, JSON-LD
(`Organization`, `ItemList`, `Service`, `BreadcrumbList`) and is in `sitemap.xml`. Pages are statically generated and
revalidate every 5 minutes, and immediately when an administrator changes a channel. The other site languages (nl, ar, pt,
fr, de) fall back to English here, exactly as the Consulting & Auditing area does. Media Network pages are excluded from the
site's DOM translator (`data-i18n-skip`) because they are authored natively.

Channel illustrations are drawn, labelled "conceptual illustration", and never imply existing infrastructure.

## Availability model

Every channel — and every location, screen and placement — has one of six statuses: `available`, `pilot`, `coming_soon`,
`temporarily_unavailable`, `planned`, `disabled`.

| Status | Visitor can |
|---|---|
| available / pilot | submit a campaign (priced from rate cards if possible, otherwise a quotation request) |
| coming_soon | request a quotation (no onboarded inventory yet) |
| planned / temporarily_unavailable | register interest in that channel only |
| disabled | nothing |

Defaults (`lib/media-network/catalog.ts`): websites → coming soon; everything else → planned. **Nothing starts as live.**
Administrators change status in the console (`PUT /api/media-network/admin/channels/:key`) with no redeploy; the change is
audited and triggers revalidation. A channel with a permission note (bus stops, terminals, media columns, LED boards)
cannot be set to available/pilot until at least one of its locations has owner permission recorded and regulatory
permission not pending. `MEDIA_NETWORK_KILL_SWITCH=1` disables every channel and refuses submissions (restart required).

## Hierarchy

`Network → Country → City → Partner → Location → Screen/website → Placement`. A placement carries its own status,
schedule hours (with time zone), capacity (`maxConcurrentCampaigns`), allowed/restricted categories, creative spec
override, measurement capabilities and rate cards. Locations carry owner/regulatory permission, and activation is blocked
while either is missing.

## Delivery adapters (no assumption of one protocol)

| Adapter | Hardware | Contract today |
|---|---|---|
| `website-tag` | websites | `public/embed/v1.js` → `GET /web/serve?placement=` (creative + sponsored label + signed beacon tokens), `POST /web/event`; registered-domain only |
| `android-tv-player` | Android TV / hotel TV | `players/android-tv` shell + the browser player: poll `GET /devices/manifest` (Bearer device token); report `POST /devices/events` |
| `browser-signage-player` | any browser/kiosk | `public/media-network-player/` — offline-capable, signature-verifying player |
| `led-controller` | LED controllers | vendor-specific; **no generic protocol** — start as `manual-ops` |
| `manual-ops` | anything else | staff update content by hand; no automation claimed |

The manifest is signed (`HMAC-SHA256`, per-device key) and carries a **lease**. Player rule: *play an item only while
`now < min(item.validUntil, manifest.leaseExpiresAt)`, and never play anything in `revoked`.* An offline screen therefore
stops showing an ad when its lease ends (default 12 h, `MEDIA_NETWORK_LEASE_HOURS`), or when the campaign ends, whichever
is first — never indefinitely. Emergency suspension removes the ad from the next manifest and lists it in `revoked`.

> The browser signage player, the thin Android TV app and the website embed script are described in [`players.md`](players.md). The browser player and embed are tested in a real browser; the Android app is source only and has **not** been built or run.

## Campaign lifecycle

`draft → submitted → (approved | changes_requested | rejected) → quoted → approved(+accepted) → scheduled → active →
expired`, with `paused` (conditions stopped holding), `suspended` (emergency) and `cancelled`.

Activation requires **all** of: campaign approved by a reviewer; quotation accepted; payment verified by finance;
at least one display creative that is malware-scanned `clean` **and** moderator-approved; every placement available with
owner/regulatory permission; and capacity within `maxConcurrentCampaigns` for the overlapping dates.
`POST /jobs/sweep` (cron, every minute) schedules/activates/pauses/expires. It is idempotent: re-running changes
nothing and audits each transition once. It also re-scans pending creatives, applies retention, and e-mails staff about
offline screens (once per 6 h) and job failures; each step retries 3 times.

Nothing is auto-published: submission only creates a *booking request* or *quotation request* for human review.

## Time

Local date-times are entered with an IANA time zone and stored as UTC. Nonexistent local times (spring-forward gap) resolve
forward; ambiguous times (autumn overlap) resolve to the first occurrence. Display-hour windows are evaluated in the
placement's zone and may wrap midnight. Covered by tests for Europe/Madrid DST transitions.

## Commercial model

Models: fixed campaign, daily, weekly, monthly, CPM, cost per verified playback, share-of-time, revenue share, fixed
placement rental, managed private network, custom quotation. **No price or revenue percentage is in code**: they are
`rate_cards`. Fixed/daily/weekly/monthly cards produce an *indicative estimate*; delivery-based models and anything without
a rate card require a human quotation. Quote → acceptance → invoice → payment *verification* are recorded by staff; **no
payment is collected by this system** (see `requirements.md`). Partner statements apply the share % stored on the
placement's rate card to paid invoice lines and report estimated audience, measured impressions and verified playbacks as
three separate numbers.

## Independence and tenancy

`saasolution` is the only operator tenant. Staff roles are valid only there; organisation roles (advertiser, agency, media
partner, location manager) are valid only for their own `orgId`. There is no role for a government/municipal platform
administrator: a credential from another tenant is refused outright (even one labelled `super_admin`). Municipal bodies that
participate do so as an ordinary `media_partner` for their own assets and never see other partners' prices, revenue or
agreements.

## Integrations and replaceability

Everything outside `lib/media-network` and `app/api/media-network` is untouched except: nav/footer links on the home
page, the language switcher hook, sitemap, robots and one CSS import. To remove the division: delete those directories,
the two `media-network` app folders and revert those small edits. Storage sits behind `transaction()`/`read()` in
`store.ts`.

**Existing ad server:** the repository contains no Media Network backend and no open-source ad-management software, so none
was integrated and none was introduced. If one is adopted later (for example an ad server for website placements) it plugs
in as a new adapter; it must not be given access to the campaign store directly.

**Existing scheduling:** partners are sent to the existing RSViP Online page (`meet.saasolution.es`) in a new tab; nothing is
loaded from it until the visitor clicks. There is no API integration with it.

**Platform connectors:** the Vercel, Neon, Supabase and Cloudflare connectors available in this session were not used and
nothing was provisioned or modified on any of them.
