# Test results

Run on 2026-12-01, Node 24, Next.js 16.3.3 (Turbopack).

| Check | Command | Result |
|---|---|---|
| Unit tests (domain logic, JSON adapter) | `npm test` | **74 pass, 0 fail, 1 skipped** (the skipped one is Postgres-only; 58 Media Network + 16 existing Health Check) |
| Same suite on the **PostgreSQL adapter**, in-process engine (PGlite) with the real migrations (incl. `0003_portals.sql`) | `npm run test:postgres` | **59 / 59 pass** |
| Same suite on a **real PostgreSQL 16 server** (throwaway container) | `MN_TEST_DATABASE_URL=… npm run test:postgres` | **37 / 37 pass**, incl. 25 concurrent read-modify-write transactions with no lost updates, append-only audit trigger, unique/foreign-key violations rolling back cleanly |
| Migration runner + JSON→Postgres import | `scripts/media-network-migrate.mjs`, `scripts/media-network-import-json.mjs` | applied twice (second run skipped); imported 100 audit rows and 10 files; second import refused |
| End-to-end API run **on PostgreSQL** (dev server), before the portals were added | `scripts/media-network-e2e.mjs` | 53 / 53, then 54 / 54 on a re-run; rows and uploaded files confirmed in the database. **Not re-run on Postgres after the portals** (the portal logic is covered by `npm run test:postgres`) |
| End-to-end API run incl. portals, website embed and player assets (dev server, JSON adapter) | `scripts/media-network-e2e.mjs` | **122 / 122 pass** (incl. console inventory management) |
| **Inventory console UI in a browser** | scripted | built partner → location → website → placement → rate card through the forms: field-level errors shown, bad domain rejected, website screen offers only the Websites channel, blockers listed then cleared as permissions/statuses were set (“Ready”), embed code shown, bottom-up delete worked. Accessibility (axe): no violations on the create-partner form or the screen panel; on the placement panel axe reports contrast on small inline labels in the long tree using the page's body colour because it cannot resolve the gradient background — **checked visually and by calculation: light text on near-black, well above AA** |
| **Player + embed in a real browser** | scripted (see `players.md`) | pairing (credentials stripped from the URL), signature verification, media cache, display, proof-of-play accepted by the server, **keeps playing with the server stopped, restarts from the service worker while offline, uploads queued plays on reconnect**; embed on a different origin: renders, label/`rel`, no cookies/storage, click and (visible-tab) impression counted, unregistered host gets nothing |
| Portal UI in a browser | scripted | sign-in by code, advertiser list/detail/pause/resume, partner overview/policy save/hold toggle all work; axe-core: 0 violations on the signed-in partner view and the Spanish sign-in page |
| Type check | `npm run typecheck` | clean |
| Lint of all new/changed code | `npx eslint lib/media-network components/media-network app/api/media-network app/media-network app/es` | 0 errors, 0 warnings. (`npm run lint` on the whole repo still reports 25 pre-existing `no-html-link-for-pages` errors in `app/page.tsx`, `app/drive/*`, `components/site/site-shell.tsx`; unchanged by this work.) |
| Production build | `npm run build` | succeeds (re-checked after the adapter); 22 pages statically generated (EN+ES × landing/advertise/partners/8 channels), 19 API routes dynamic |
| End-to-end API run (dev server) | `scripts/media-network-e2e.mjs` | **54 / 54 pass**, run twice back-to-back |
| Accessibility (axe-core, WCAG 2.0/2.1/2.2 A+AA tags) | in-browser, 5 pages: landing, hotel-tv, ES advertise, partners, terminals | **0 violations**; axe flagged `color-contrast` and one `aria-valid-attr-value` as "needs review" on the wizard page (gradient heading text; one reference fixed afterwards) |
| Mobile (375 px) | browser emulation | no horizontal overflow; single-column layout |
| SEO | fetched HTML | canonical, hreflang en/es/x-default, OG/Twitter, JSON-LD on landing + channel pages; `robots.txt` disallows `/api/` and `/media-network/admin`; 22 media-network URLs in `sitemap.xml` (88 entries counting their hreflang alternates); unknown slugs return 404 |
| Interactive wizard in a browser | scripted | validation errors, focus stays in inputs, draft save + resume banner, upload with spec check, e-mail verification, consent gates, submit → reference number |

## What the unit tests prove (`lib/media-network/media-network.test.ts`)

Channel catalog honesty (nothing defaults to live; permission notes on public infrastructure) · status → action mapping ·
admin status change audited · **DST**: Europe/Madrid spring gap and autumn overlap, CET/CEST offsets · hour windows incl. wrap
past midnight · TOTP against the RFC 6238 vector · scrypt keys, signed tokens bound to purpose/subject/expiry · rate limiter ·
auth: unknown key, missing MFA, wrong tenant; credential-guessing lockout that does not throttle good traffic ·
RBAC and tenant isolation incl. municipal admin denied · creative verification by bytes + per-placement specs · e-mail
verification (lockout, supersede) · draft tokens · submission refusals (unverified, invalid, no disclosure, bad dates, bad
creative, closed channel) · quotation vs booking classification · manual-review categories · priced estimate (weekly rounding)
· activation gates (approval, quote, payment, scan, moderation) · sweep idempotency and exactly-once audit · lease-bounded
manifest and emergency revocation · expiry · pause/resume when permission is lost · capacity per overlapping dates · hierarchy ·
partner tree isolation · partner statement keeping estimate/impression/playback separate and taking share % from data ·
outreach compliance gate + bilingual hotel template · privacy export/erasure/retention · hash-chained audit tamper detection ·
transaction rollback.

## What the end-to-end run proves

Anonymous/wrong-key/foreign-origin refusal; channel control without deploy; refusal to take public infrastructure live
without recorded permissions; disguised SVG/EXE uploads rejected; spec enforcement; full advertiser → reviewer → finance →
scheduler → device path; unsigned media refused and signed media served with hardening headers; sweep refuses without its
secret and is idempotent; device manifest with lease + signature; proof-of-play accepts valid and rejects bogus plays;
reports keep the three measurement tiers separate; emergency suspension revokes; audit chain intact; partner application →
verification → photo upload → approval; interest needs consent; data-request recorded; outreach draft cannot be sent
unapproved or without a lawful basis.

## Not tested (and why)

* **Real signage/TV hardware, the Android TV app (never compiled), long-duration soak, MP4 playback on target TVs, other browsers and ad blockers.** Offline behaviour was verified in a desktop browser, not on a TV.
* **ClamAV** — only the fail-closed path and the dev bypass; no `clamd` was available.
* **Your production PostgreSQL provider** (poolers, TLS settings, role/RLS setup) and load on larger tables — see `requirements.md`.
* **Real SMTP delivery** — development uses an in-memory outbox; no SMTP credentials were provided.
* **Load/performance and multi-instance behaviour.**
* **Screen-reader and keyboard walkthrough by a person**, and real devices/browsers beyond the embedded Chromium. Automated axe cannot prove WCAG 2.2 AA conformance.
* **Spanish copy** was written natively but has not been proof-read by a Spanish-speaking reviewer or counsel.
