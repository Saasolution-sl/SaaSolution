# Marketplace staging implementation

> Update, 5 December 2026. Local signup access and persistent n8n mail and maintenance workflows have now been installed and verified. See [Signup and automation verification](signup-automation.md) for the current scope, evidence and local-host dependency. The earlier staging execution notes below describe the previous verification state.


## Audit and implementation plan

The SaaSolution website commit `402ac62` contains the advertiser wizard, OTP portal, partner portal, MFA administration, inventory, rate cards, PostgreSQL and JSON adapters, malware scan, signed player manifests, website SDK, playback queue and lifecycle sweep. The branch `feat/media-marketplace-staging` extends these components. The working copy containing the landing-page redesign is separate.

The Media Network deployment runs Xibo for signage and Revive for website advertising. Its operations report documents real software-player proof of play, private databases, Caddy, monitoring and local backup restoration. Retain both providers. CeutaContigo has independently switchable institutional ad rails in its own repository. The public marketplace route returned HTTP 404. The commercial checkout must never target public Ceuta zones or Xibo display groups. The separate HospitalityTV Android source and HospitalityOS repositories exist. Native hardware and guest-mode acceptance require dedicated tests.

VPS audit on 3 December 2026 confirmed healthy Xibo, Revive, Caddy and ca-n8n 2.42.2 backed by PostgreSQL. Eight existing workflow names concerned RSVIP, marketing and Chatwoot. Providers, workflow logs and credential values stay private. A ClamAV service exists for a different application. Reuse requires an authorized staging endpoint. The web app stores private assets through its existing blob adapter.

| Phase | Delivery and verification target |
| --- | --- |
| 0 | Identify authoritative repositories, operating boundaries, database and delivery integrations |
| 1 | Self-service inventory, quote, technical and policy gates, preview evidence, atomic reservations, sandbox checkout |
| 2 | Verified payment, idempotent fulfillment, automation, bounded playback, proof and expiration |
| 3 | Partner allocation, invoices, delivery report and reconciliation |
| 4 | Configurable placement and time/demand pricing with commercial bounds |
| 5 | Source-labelled audience observations, separate from delivery |
| 6 | Test both storage adapters, browser flow, provider, backup/restore and rollback |

## Delivery status on 4 December 2026

The release candidate runs on an isolated local website origin, a PostgreSQL 16 database, ClamAV, a paired Chromium player and a genuine Stripe sandbox. An advertiser completed the standard purchase and delivery path for a pre-reviewed 1920 × 1080 PNG on the demonstration shopping-mall screen. The public website, public signage estate and physical hotel rooms still require their own release acceptance.

| Phase | Implemented and exercised | Remaining acceptance or functionality |
| --- | --- | --- |
| 0 · Audit | Website, Play Store application, Xibo, Revive, CeutaContigo rails, Caddy, existing n8n and database boundaries identified | Map provider endpoints to contracted commercial inventory |
| 1 · Marketplace | Bilingual OTP portal and wizard, registered channel types, atomic bulk onboarding API, location comparison by price, validated media, exact-size preview, explicit approval, expiring reservation and test checkout | Map and venue photography, perspective geometry, searchable asset library, jurisdiction-aware review and unrestricted creative onboarding |
| 2 · Fulfilment | Verified payment provisions the campaign, signs manifests, caches checked media, records device proof, expires the campaign and exposes its report. The exported n8n workflow executed on the VPS against the real staging API | Publish a scoped schedule on the permanent staging origin, verify site-specific hardware and provider adapters, establish a delivery SLA |
| 3 · Financial operations | Sandbox invoice, monthly partner JSON statement, currency-separated pending and earned balances, partial and full refund reconciliation and replay handling | Approved tax invoices and credit notes, configured commercial agreements, chargeback lifecycle, settlement and payout authorization |
| 4 · Pricing | Versioned placement rates, capacity and local-time factors, dated event and seasonal factors, bounds, tax, multi-site total, configurable packages, budget suggestions and simulated estimates | Inherited regional/network tariffs, coupons, contractual margin rules, audience-based price approvals and further recommendation strategies |
| 5 · MediaInsights | Staff and authorized partners can append estimated or measured observations with a source, period, method, confidence and external reference. Idempotent repeats preserve history | Connect actual data sources, define acceptable confidence and commercial use. Audience estimates require sourced observations |
| 6 · Readiness | Automated suites, emulator, sandbox payments, browser proof, dependency scan and PostgreSQL restore rehearsal | Hosted acceptance, long-duration representative load and fault testing, accessibility audit, legal and security sign-off |

### Ownership and integration

| Component | Authoritative source and change |
| --- | --- |
| Website, MediaBoard, Advertiser Portal, Partner Portal, MediaHQ | `Saasolution-sl/SaaSolution`, branch `feat/media-marketplace-staging`. Routes under `app/api/media-network`, views in `components/media-network`, business logic in `lib/media-network`. Existing marketing pages and EN/ES routing provide the entry point |
| Media Engine, MediaDevices and SDK | The same repository serves the player, signed manifest, device sync, offline cache, proof endpoint and existing website embed. Each device is distinct from its sellable placement. Public web impressions/clicks and device playbacks have distinct counters |
| HospitalityOS TV / MediaDisplay | Android worktree `../hospitality-tv`, branch `feat/shared-mediadisplay-staging`, Play application ID `es.hospitalitytv.app`. The app uses managed restrictions and the same web player. Hospitality is the default. Guest offers require the guest to enter Entertainment. Dedicated signage uses the configured player once setup is complete. Backgrounding the screen releases its WebView |
| Infrastructure | Existing VPS `ca-n8n`, PostgreSQL, Xibo, Revive and Caddy were inspected. Live provider installations, institutional access and Play release signing remain separately administered |

### Booking, pricing and approval

1. A verified advertiser submits a draft, uploads media and specifies its local schedule. The marketplace filters by geography, channel, partner status, permissions, category, fresh device heartbeat, demo designation, media specifications and proof capability.
2. Campaign windows use UTC instants on five-minute boundaries, up to 31 days. Weekday and opening-hour rules use the placement timezone. A requested play consumes its duration plus two seconds of slack. Exclusive bookings reserve the whole sellable portion of each cycle, including cycles between purchased plays. Blackouts remove unavailable cycles.
3. The server calculates each cycle's effective hourly reference rate from the placement base and basis-point factors for demand, local peak time and one dated period. A period applies from its inclusive start to its exclusive end. Overlapping dated rules are rejected. The demand tier with the highest inclusive threshold at or below consumed capacity applies. The rate is rounded half-up then clamped. Sum the rate times purchased seconds and divide by 180 with half-up rounding to price a 15-second spot every five minutes for an hour. Tax rounds per placement line. Money arithmetic uses integers and bigint ratios. Sandbox checkout supports EUR, GBP and USD. All current seed tariffs are fictional EUR tariffs.
4. Budget suggestions price up to twelve eligible placements using the same service, select affordable distinct screens, and recalculate the combined quote. They create no holds. Approval and payment repeat the eligibility checks. Audience exposure carries no delivery guarantee.
5. The PostgreSQL adapter serializes writers with a transaction advisory lock. New reservations and expired holds update atomically. An active-booking uniqueness constraint and the per-slot proof index protect retries. The one-writer JSON adapter is for local development. The snapshot adapter reads full tables on each transaction. It needs workload-specific benchmarking before deployment at scale.
6. Quotes retain line amounts, allocations, hours, slot times, media hashes, rule versions, policy/terms versions and expiration. PostgreSQL prevents changes to the booking evidence and the recorded approval. New approvals additionally capture the immutable campaign dates, customer organization, quote, renderer version, currency, total and nine affirmative confirmations. Older sandbox approvals retain their original evidence format.
7. Asset signatures and dimensions, private storage, malware scanning, category rules and the policy's reviewed SHA-256 list gate paid sandbox media. New creatives, mismatched dimensions, regulated categories and destination URLs take the exception path. The current reviewed-image workflow covers PNG. Broader video, audio, text, QR, flashing and landing-page review require further implementation. A checksum identifies specific reviewed bytes.

A configured package selects its exact member placements. The server verifies their availability, currency, membership and screen uniqueness. The package factor multiplies the other price factors before applying each placement's floor and ceiling. The administrator can simulate the reference hourly price before saving. Changing a package version affects future quotes. The demonstration City Reach package groups the two bus-stop fixtures at their individual rates.

### Payment, device and finance operations

The browser redirect returns the advertiser to the portal. The server verifies Stripe's signed event, retrieves the Checkout Session, checks test mode, amount, currency, identities, quote, fingerprint and reservation validity, then writes the invoice, booking, campaign, ledger and outbox transactionally. A paid session arriving after its hold or authorization expired creates a recovery exception. The optional sandbox exception-refund worker uses a stable Stripe idempotency key. A frontend status or an expired hold cannot authorize playback.

Each manifest restricts its device, media, purchased slot and offline lease. The player verifies the manifest and media checksum, caches the bytes, and queues completed plays with their start, end and booking slot. The endpoint checks device ownership, authorized version, interval, duration and replay identity. The next sync propagates revocations. Offline devices stop when the earlier of slot expiry and lease expiry is reached. The default lease is 12 hours. A proof event verifies device-reported rendering. Human presence, viewing and verified human impressions require separate measurements.

The demo agreement allocates a configurable share of pre-tax placement revenue. A verified payment creates a pending entry. After the seven-day offline proof window closes, delivered plays determine earnings. Refunds reduce pending allocations before settlement or generate proportional adjustments afterwards. A full refund voids the test invoice and revokes the campaign. Earnings and pending balances stay separated by currency. The UTC monthly statement contains only the owning partner's placement totals. The sandbox creates no transfers.

### Versioned API

All paths below start with `/api/media-network/`. Use the existing portal session or scoped staff credentials and MFA as appropriate. Job and device credentials have separate scopes.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `channels` | Channel catalogue, registered custom names and availability |
| POST | `admin/v1/channels` | Create a planned channel from a template and EN/ES names, with its own supported sizes |
| POST | `admin/v1/inventory/batch` | Up to 100 creates or updates in one transaction. Supply `importId` and ordered rows with `ref`, `kind`, `fields` and optional existing `id`. Parent fields can use an earlier row reference such as `@venue`. An identical retry returns the original IDs |
| GET / POST | `admin/v1/marketplace` (GET), `admin/v1/placements/{id}/tariff` (POST) | Financial exceptions and demo tariff configuration. Submit the expected prior version, new tariff and simulation flag |
| POST | `admin/v1/packages/{id}` | Simulate or save a versioned bilingual package containing 2–12 distinct eligible screens. Package multipliers use basis points and each placement keeps its own price bounds. The quoted membership and package version are stored in the booking |
| POST | `admin/v1/placements/{id}/observations` | Source-labelled audience observation |
| GET / POST | `portal/partner/{partner}/placements/{id}/v1/observations` | Read or append observations on an authorized partner placement |
| GET | `portal/partner/{partner}/v1/statements/{YYYY-MM}` | Download the partner's UTC monthly statement |
| POST | `portal/campaigns/{id}/v1/recommendations`, `estimate`, `quote`, `checkout` | Budget suggestion, simulated price, held price and approved Checkout Session. The four actions share the same prefix |
| GET | `portal/campaigns/{id}/v1/report`, `confirmation`, `invoice` | Authenticated JSON downloads. Confirmation requires approval. Invoice requires issuance |
| POST | `v1/stripe`, `v1/operations` | Signed Stripe events and bearer-authenticated recovery jobs |
| GET / POST | `devices/manifest` (GET), `devices/receipts` and `devices/events` (POST) | Signed per-device playlist, authenticated cache acknowledgement and proof ingestion |

### n8n installation and recovery

The VPS has one personal n8n project. The [reconciliation workflow](../../deployment/n8n/saasolution-media-staging.json) exports unpublished, with a manual trigger and a one-minute schedule. Both call the same authenticated operations endpoint. A transactionally persisted outbox carries correlation IDs, retry timing and terminal failure state. The Media Engine owns time-critical playback. PostgreSQL owns financial records and reservations.

On 4 December 2026 the VPS executed the export with the image ID of the running `ca-n8n` 2.42.2 container. An ephemeral CLI process imported the workflow and a temporary header credential into tmpfs-backed SQLite. Its HTTP node reached the actual staging API over a loopback-only SSH forward and received HTTP 200. No second n8n service was installed. The test only exposed the operations method/path to the one-time credential. Its host image, import compatibility, credential binding and HTTP node were exercised. Persistent project publication, timer firing and the proposed public TLS origin are separate checks. Reproduce from the local staging checkout with `node --env-file=.env.local scripts/media-marketplace-n8n-check.mjs vps`. [n8n Server CLI](https://docs.n8n.io/hosting/cli-commands/)

| Requested workflows | Current coverage |
| --- | --- |
| SM-01–03 | Existing OTP and upload endpoints perform onboarding and validation. Reviewed-image policy executes in the backend. A general moderation worker and n8n onboarding connectors remain open |
| SM-04–11 | Operations sweeps reservations, polls unresolved payments, advances campaign status and checks delivery. Payment reconciliation, manifest sync, proof ingestion and expiry run in their owning services. Dedicated cross-provider deployment acknowledgements need acceptance |
| SM-12–17 | Backend issues sandbox invoices, computes allocations and exposes reports. Operations retries recoverable exceptions. Delivery of email receipts, credit notes, contractual make-goods and operator escalation still need integrations |
| SM-18–22 | Partner statistics API, tariff governance, device readiness checks, dead letters and audit entries exist. Automatic renewals, third-party collectors, cross-system alert delivery and scheduled commercial pricing updates remain open |

For hosted acceptance, designate an existing n8n project or folder for SaaSolution Media staging. Import the JSON there, keeping it inactive. Set `SM_STAGING_ORIGIN` to the reachable backend origin. Where n8n variables are unavailable, enter the full HTTPS operations URL in the HTTP Request node. Bind a staging HTTP Header Auth credential with the header name `Authorization` and the value `Bearer <staging job secret>`. Execute once and inspect the 200 response, then check the corresponding application outbox/audit state. Enable the schedule after this check. On rollback deactivate this workflow, retain its execution history and restore the versioned export into the same staging scope. Existing unrelated workflows have separate ownership.

The suggested origin is `https://media-staging.saasolution.es`. On 4 December 2026 the hostname returned NXDOMAIN. The Android allowlist already includes it. Point it to the designated staging ingress with TLS, configure only the staging database, and register the sandbox webhook at `/api/media-network/v1/stripe`. Limit `/api/media-network/v1/operations` to the n8n network where available and retain bearer authentication. A registered Stripe HTTPS webhook must be reachable by Stripe. A local development run can use the Stripe CLI forwarding command below. [Stripe webhooks](https://docs.stripe.com/webhooks)

### Acceptance evidence

| Check | Result |
| --- | --- |
| Latest advertiser journey | `cmp__4QetejcbKIt` completed in 538 seconds on 4 December 2026. A separate 585-second run also passed. The driver created the draft and verified email via the actual HTTP API, uploaded the PNG to ClamAV, then used the advertiser UI and Stripe-hosted test card checkout |
| Financial evidence | Stripe independently returned a completed, paid, test-mode EUR 4.00 session. The sandbox invoice shows EUR 4.00 paid. All nine approvals were recorded. The partner ledger showed EUR 1.00 pending immediately after expiry |
| Package booking | A separate advertiser selected City Reach in Chromium and reserved both eligible bus stops for EUR 2.00. Testing found a channel-template mismatch on the landscape upload. The fix validates against the configured local placements and repeats per-target checks before payment |
| Device evidence | One authenticated cache acknowledgement matched the approved SHA-256. The device reported one purchased playback from 09:15:00.154 to 09:15:15.156 UTC. The report contained one verified event, zero missed slots, an expired campaign and the approved hash |
| Document evidence | Authenticated downloads returned the immutable confirmation, issued invoice status and itemized delivery proof. The confirmation remains byte-equivalent as a JSON value after playback and refunds in the domain regression |
| Exception evidence | An earlier sandbox purchase missed its slot when its test driver timed out. On that separate purchase, Stripe succeeded on EUR 1.00 then EUR 3.00 of refunds. Replaying provider events left the invoice void, cumulative refunds at EUR 4.00 and the partner ledger net at zero |
| Storage tests | JSON suite 86 passed and one PostgreSQL-only test skipped. PGlite suite 71 passed. Native PostgreSQL 16 passed all 12 marketplace tests. Two simultaneous migration processes applied all eight migrations once to a fresh database. The tests cover contested exclusive capacity, immutable approvals, discount floors, refund replays, batch rollback and placement-specific upload checks |
| Restore | A custom-format snapshot restored into a separate database. All 27 public tables matched by row count and aggregate row digest, including private media blobs, signatures, audit and financial evidence |
| Android | Debug APK built, 53 JVM tests passed, including three checks of enrollment and navigation boundaries. The isolated Android TV emulator installed the APK and launched the hospitality activity. Physical TV and remote-management acceptance are pending |
| Accessibility | axe-core evaluated the English and Spanish advertiser wizard entry and authenticated campaign detail at 390- and 1440-pixel widths. Eight checks completed with zero detected WCAG A/AA violations or horizontal overflow. Manual keyboard, assistive-technology and later-step acceptance remain open |
| Security and build | The production Next.js build and TypeScript check passed. ESLint found zero issues across the 85 checked files. The full website lint run still fails on existing links in unrelated pages. The production dependency audit reported zero known vulnerabilities |
| n8n | The CLI from the installed VPS image imported and ran the exported manual reconciliation path with a temporary header credential. The real backend returned HTTP 200. Public DNS, production activation and a continuously firing hosted schedule are pending |

To verify the most recent purchase without making another payment, run `node --env-file=.env.local scripts/media-marketplace-verify.mjs`. For the browser accessibility check use `node --env-file=.env.local scripts/media-marketplace-accessibility.mjs`. The real database migration check uses `scripts/media-marketplace-postgres-check.mjs`. The Docker restore rehearsal uses `scripts/media-marketplace-recovery.mjs`. Both retain their new verification databases so the operator can inspect the evidence.

### Reproduce the local demonstration

Use Node with TypeScript stripping and `--env-file` support, Chrome, the Stripe CLI, local PostgreSQL and a healthy ClamAV daemon. Use the existing test-only Stripe project. The `.env.example` configuration lists the environment names. Keep the actual `.env.local` and private pairing file out of Git.

1. In the website worktree run `npm ci`. Set `MEDIA_MARKETPLACE_MODE=sandbox`, `MEDIA_MARKETPLACE_ORIGIN=http://127.0.0.1:3499`, a dedicated localhost test database, a new signing secret and job secret, the private sandbox data directory, and the ClamAV host/port. Use a test-mode Stripe key scoped to this sandbox. Development OTP is read from the dev outbox in this test. Hosted staging requires a staging mail sink.
2. Run `node --env-file=.env.local scripts/media-network-migrate.mjs --dry-run`, then repeat without `--dry-run`. Run `node --env-file=.env.local scripts/media-marketplace-seed.mjs`. The seed labels three placements and writes private pairing information on first creation.
3. Start `npm run dev -- --webpack -H 127.0.0.1 -p 3499`. Forward the six test events with `stripe --project-name media-marketplace listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.dispute.created --forward-to http://127.0.0.1:3499/api/media-network/v1/stripe`. Put the listener signing secret into the local secret configuration and restart the app if it changed.
4. The test reads the reviewed PNG at `../players/assets/demo-institutional-landscape.png`. A standalone checkout can use `MEDIA_DEMO_PNG` to point to identical reviewed bytes. Run `node --env-file=.env.local scripts/media-marketplace-e2e.mjs`. Allow a full purchase window and its five-minute cycle to elapse. The script creates an advertiser, uploads the creative, submits the campaign, opens the portal, accepts the nine confirmations, checks out on Stripe and keeps the paired Chromium player open until expiry.
5. Use `npm test`, `npm run test:postgres`, `npm run typecheck`, `npm run build` and `npm audit --omit=dev`. For native Android use `:app:assembleDebug :app:testDebugUnitTest`. Managed enrollment uses `media_mode`, `media_host`, `media_device_token` and `media_manifest_key`. Provision the last two through managed configuration. Verify cold launch, remote navigation, backgrounding, emergency takedown and offline expiry on dedicated hardware before commercial enrollment.

### Database migrations, release and rollback

| Migration | Purpose |
| --- | --- |
| 0004 | Bookings, proof fields and uniqueness, automation outbox, financial ledger and placement tariff |
| 0005 | Financial scope policies, append-only ledger, immutable booking and approval evidence, independent late-payment recovery |
| 0006 | Source-labelled historical MediaInsights observations and staff scope policy |
| 0007 | Extensible channel definitions and catalogue index |
| 0008 | Versioned sandbox package definitions with staff-scoped access |

The migration runner orders files, serializes deployers and records each migration in the same transaction as the schema change. Dry runs inspect the current database. Keep a custom-format database backup and snapshot the secret configuration in the approved secret store before releasing.

1. Deploy the website and migrations to isolated staging. Preserve the previous release artifact, database backup, device enrollment configuration and workflow export. On PostgreSQL the existing blob store is included in the database backup.
2. To drain the marketplace, set `MEDIA_MARKETPLACE_BOOKINGS_PAUSED=1` on all staging app instances. Keep the payment endpoint and reconciliation job running while open sessions, pending payments and already confirmed deliveries settle. Check Stripe sessions against bookings, invoice state and the ledger. For urgent takedown, use the existing campaign suspension and verify revocation at devices.
3. After the drain, disable `MEDIA_MARKETPLACE_MODE`, revert the application release and deactivate the scoped n8n staging workflow. Retain the additive tables and backups for reconciliation. Restore the Android managed mode to `hospitality` for enrolled test units. Previously cached devices honor their last authorized lease until they sync or it expires.
4. For recovery, run `pg_dump -Fc -f marketplace.dump <source>` through a credential-managed connection. Restore with `pg_restore --exit-on-error --single-transaction -d <fresh-recovery-db> marketplace.dump`. Compare counts and stable row digests for every table, including blobs, audit, approvals and ledger. Verify the last paid invoice and delivered event in the recovered app before any approved traffic switch. Protect and retain backups under the agreed schedule.

### Security, privacy and launch decisions

Tenant ownership, portal OTP, staff MFA and permissions, request validation, signed media and manifests, private storage, ClamAV, webhook signatures and database constraints protect the tested path. The staff-level Postgres adapter reads a synchronized application snapshot and tenant checks remain essential at each endpoint. Keep a dedicated least-privilege app role, separate public-sector credentials and restricted operations access. A transient local test job credential appeared in a failed test's diagnostic output, was rotated and the test's error output was shortened.

Before commercial activation, obtain approved terms, cancellation, recovery and refund rules, rights, insurance and partner agreements. Finance must determine the jurisdiction and tax evidence required for each transaction, including IPSI where applicable in Ceuta. Issue the statutory invoice and credit-note formats only after that review. The current downloadable invoice is sandbox JSON. [Spanish General Advertising Act](https://www.boe.es/buscar/act.php?id=BOE-A-1988-26156) · [Ceuta and Melilla tax legislation](https://www.boe.es/buscar/act.php?id=BOE-A-1991-7645)

Document controller/processor roles, purpose, legal basis, access rights, retention and deletion for leads, media, payment references, audit trails and backups. Collect aggregate audience measurements and separate device proof from people counts. For public-sector integrations, identify the institutional boundary and classification, applicable ENS controls, responsible owners, incident handling, supplier evidence and assessment process before rollout. [AEPD principles](https://www.aepd.es/derechos-y-deberes/cumple-tus-deberes/principios) · [ENS regulation](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

Engineering decisions for the staging slice include a five-minute grid, five/ten/fifteen-minute frequency choices, a maximum 31-day campaign, five-to-thirty-second creatives, a default 45-minute hold, seven-day offline proof reconciliation, a reviewed-image policy and one shared rendering engine. Commercial approval is still required for production rates, fees, tax jurisdiction, margins, recovery terms and payout arrangements. A separate live-payment implementation and acceptance gate would be needed. Configuring a live key cannot enable sales in this build.

For the next release, establish the staging hostname, project and restricted credential, then run the same paid test on that origin and on a managed test device. Complete open media moderation, hardware/provider readiness, scale and accessibility acceptance before admitting additional inventory. Preserve the operating Xibo and Revive paths until a pilot verifies parity and rollback.

