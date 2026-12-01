# Assumptions, limitations and what is still required

## Assumptions made

1. The site had no database or login (stateless, SMTP only). Storage therefore has two adapters behind one interface: a JSON file (default) and **PostgreSQL** (`MEDIA_NETWORK_DATABASE_URL`). No database was provisioned for you and the Vercel/Neon/Supabase/Cloudflare connectors were not used.
2. English lives at `/media-network/*` (the exact paths requested) and Spanish at `/es/media-network/*` with **identical slugs** (e.g. `/es/media-network/bus-stops`). Localised Spanish slugs would be a small follow-up. nl/ar/pt/fr/de fall back to English.
3. No channel is live. Websites default to *coming soon*; everything else to *planned*. Only an administrator can change that.
4. Prices and revenue shares are data. The demonstration seed contains illustrative figures, clearly marked `[DEMO]`.
5. "Payment verification" means staff recording a payment received outside the system. No payment provider is integrated.
6. A reviewer must approve every campaign and creative; nothing is auto-published.

## Limitations of what was delivered

* **Storage:** the PostgreSQL adapter reads whole tables per transaction (fine for thousands of rows; targeted queries are needed at scale). It was verified against PostgreSQL 16 and PGlite, not your production provider — if you use a pooler, confirm it supports session-level behaviour for transaction-scoped advisory locks (PgBouncer transaction mode does; some serverless poolers differ). The JSON adapter still needs a persistent single-writer disk.
* **Portals** (advertiser and partner) exist, with e-mail-code sign-in. Not modelled: separate multi-user/agency accounts (an agency uses the contact email of each campaign), per-location-manager logins, staff-invited users, edit-in-place of campaign details after submission (change requests go through staff), partner editing of hours or hardware details, online payment, and invoice/quotation PDFs. Notification e-mails are short and best-effort.
* **Players:** the browser player and the website embed are built and tested in a real browser. The **Android TV app is source only — never compiled or run** (no Android SDK available), and nothing has been tested on real signage or hotel-TV hardware, in long soak runs, or with large videos (held in memory while playing). Not built: LED-controller adapters (`manual-ops` until a vendor protocol is chosen), remote reboot/screenshot/OTA for players, a console screen for registering website domains and creating screens (API only today), per-impression viewability beyond 50 %/1 s, and ad-blocker workarounds.
* **Admin console:** English only. Inventory is fully manageable (create/edit/retire/delete partners, locations, screens/websites, placements; rate cards; pairing; embed snippets). Not built: bulk CSV import of locations/screens, a map view, editing a placement's creative-spec override, per-placement price simulation, and undo (deletion is permanent but only allowed when nothing depends on the record).
* **Quotation PDF/e-mail, invoice numbering/issuing, VAT handling and partner statements delivery** are not built. Quotes, acceptances, invoice records and the statement calculation are.
* **Recurring schedules** are expressed as daily hour windows (with optional weekdays) within a campaign date range; arbitrary RRULE-style recurrence is not implemented. Rotation uses priority + frequency weight in the manifest; the player decides the exact order.
* **Device health** is "last seen" plus stale alerts; no hardware telemetry.
* **Rate limiting** is per instance. **TOTP replay** within a 30 s window is not blocked. No staff SSO.
* **Moderation** is manual; there is no automated content classification.
* **Existing ad-management backend:** none exists in the repository, so none was integrated.
* **Scheduling integration** is a link to `meet.saasolution.es`; there is no API/webhook link recording demo bookings.
* Spanish copy and legal texts need native/legal review. Public pages say "consult" nothing legal; the privacy text is a short notice, not a replacement for the site's Privacy page (which should be updated to describe this processing).
* Nothing has been committed or pushed; local `.env.local` (git-ignored) holds a **development-only** credential and signing secret.

## Needed from you before any channel goes live

| Item | Needed for |
|---|---|
| A PostgreSQL database dedicated to Media Network (managed or self-hosted), a least-privilege app role, TLS and backups | everything that submits data |
| SMTP account/domain with SPF/DKIM/DMARC for `MEDIA_NETWORK_FROM_EMAIL` | verification codes, notifications |
| ClamAV (`clamd`) instance | any creative approval |
| Production secrets and the first staff credentials with authenticator enrolment | admin access (MFA is mandatory in production) |
| Scheduler hitting `/jobs/sweep` every minute | activation, expiry, retention, alerts |
| Commercial terms: rate cards, partner share %, payment terms, invoicing process and payment provider (live collection stays off until approved) | quotes, invoices, statements |
| Legal review: LSSI/GDPR texts, retention periods, advertising-category policy, sponsored-content labelling, outreach lawful-basis policy, terms of service for advertisers and partners, partner agreement template | launch |
| Updated site Privacy, Legal notice and Cookies pages covering Media Network | launch |
| Hardware/software agreements: HospitalityTV integration decision, TV models/OS per hotel, building/signing/testing the Android app on your TV models (and MDM or default-launcher setup), LED controller vendor protocols | Phase 2–3 |
| Written owner permission and municipal/regulatory authorisation per public asset (bus stops, terminals, columns, LED) | Phase 3–4 (enforced by the console) |
| Partner agreements and content policies per partner | each partner going live |
| Spanish-speaking review of copy; localised slugs if wanted; translations for other languages | SEO/UX |
| Decision on advertiser/partner self-service portal and on any third-party ad server | beyond Phase 1 |
