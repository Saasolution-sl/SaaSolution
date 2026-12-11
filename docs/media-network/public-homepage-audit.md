# SaaSolution Media public homepage and confidentiality audit

> Correction, 5 December 2026. The confidentiality change blocked first-time signup despite retaining the forms. Email-verified signup access has now been restored and n8n delivery and scheduled maintenance verified. See [the current verification report](signup-automation.md).

**Verified locally on 5 December 2026.** The public entry point is `/media-network`. The English homepage and its six translations now present SaaSolution Media as a centralised advertising partner. The review covered the shared corporate site in this checkout, the compiled Next.js application and an isolated mail receiver. Production hosting and external product sites were outside the local check.

## Public changes

The homepage uses the supplied headlines, mission, business and partner sections, four brand pillars and contact form. The illustration and social preview use an abstract folded loop in the existing lime, paper and dark-green palette. The business and partnership links select the corresponding enquiry category. A neutral sign-in link in the footer leads existing users to their portal.

The new form reuses the Media mailer, origin checks, payload limits, rate limiter, honeypot pattern and staff inbox. Each category appears in the staff notification subject. The visitor's email is the reply-to address. The form confirms delivery after the mail transport accepts the message and retains the visitor's text when delivery fails. The development preview uses the existing development outbox.

## What was publicly visible

| Finding | Previous disclosure | Local result |
| --- | --- | --- |
| 1 · High | The homepage, navigation, visual descriptions and channel pages identified eight planned channels, rollout phases, first-market geography, availability and onboarding steps. | Eight channel URLs per language return 404. The former advertising and partner entry URLs lead to the relevant public section. Role-checked workspaces retain the original operational forms and channel details. |
| 2 · High | The public catalogue API listed channel identifiers, phases and statuses. The original form, portal and console bundles contained operational vocabulary and translations. | Catalogue, workspace modules and creation endpoints enforce server-side access. The production client files were scanned independently of which links the homepage loads. |
| 3 · High | SEO descriptions, social metadata, channel/service structured data, geographic fields, sitemap entries, corporate product pages, dictionaries and downloadable product artwork could identify plans and internal products. | The sitemap lists the seven Media homepages. Localised metadata and structured data describe the brand and page. The corporate references and stale public translation keys were removed. The product artwork is retained inside the repository's internal documentation directory. |
| 4 · Medium | Anonymous visitors could download the full browser-player implementation and its type declarations. | The public bootstrap preserves pairing URLs. A paired device receives the runtime through a short-lived grant. The browser test covered online pairing and offline restart. |

The old public descriptions included websites, bus stops, media columns, LED boards, hotel televisions, shopping centres, restaurants and terminals. The new public copy omits channel-specific capacity claims, campaign deployment details, pricing, partner remuneration, planned integrations, internal names, audience figures and future markets. Internal product documentation remains available in the checkout.

## Functionality and access

The implementation reuses the existing advertiser, partner, staff and device credentials. The workspace checks the current role or customer identity before returning a tool. Staff API actions still use their original permissions and MFA rules. A returning visitor can resume an existing draft with its original token. The file adapter now reads committed data across the separately loaded page and API modules, so new drafts and changes to access are visible in both.

Local verification exercised campaign requests and review, partner applications and approval, customer and staff sign-in, scoped data, inventory, the website embed, device authentication, signed manifests and browser-player offline startup. The existing operational applications, integrations and repositories were retained. This checkout does not contain independently runnable copies of every product named in the brief, so the results do not certify every external product deployment.

## Validation

| Check | Result |
| --- | --- |
| Production build and standalone TypeScript check | Passed. Next generated 89 pages. |
| ESLint | Completed with zero errors and two existing warnings, for a generic image component and the PostCSS default export. |
| Application tests | 87 passed. The PostgreSQL-specific test is skipped on the file adapter. |
| PostgreSQL adapter and migrations | 71 passed against PGlite. The file-adapter regression is skipped in this run. |
| Existing isolated HTTP integration suite | 126 passed, covering the catalogue boundary, campaigns, inventory, partners, portals, embed, devices and player access. |
| Local production browser, signed in | Staff MFA opened the protected console. Both operational forms mounted. Customer and partner OTP sign-ins loaded their own modules, opposite-role access was denied, and sign-out removed access. A saved draft resumed and could not create another campaign. |
| Local production browser, paired device | The device obtained its signed manifest, cached the authenticated runtime and restarted with the stored manifest while offline. |
| Languages and layouts | English, Spanish, Dutch, Arabic, Portuguese, French and German passed the language-switch, CTA, metadata and form-label checks. At 1440 × 900 and 390 × 844 there were no automated axe violations or horizontal overflow in any of the 14 combinations. Desktop and mobile screenshots were visually inspected. |
| Enquiries | All three categories reached a local TLS SMTP receiver. Recipient, reply-to, subject and message matched. Invalid input, missing consent, untrusted origin, bot submission and delivery-failure behavior were checked. |
| Public surfaces | Checked seven HTML and React Server Component responses, seven portal sign-ins, 14 former entry URLs, 56 retired channel URLs, ten private or retired file paths, anonymous API/module boundaries and the sitemap. Scanned all 35 production JavaScript/CSS files for the former disclosures and checked for published source maps. |

## Remaining risks and business decisions

- **Historical copies.** Previously published pages, search snippets, social previews and cached bundles may still disclose earlier content. Their state requires a separate production release and cache review.
- **Operational clients.** Registered websites and paired devices need browser code to perform their jobs. A recipient can inspect code already delivered to their client. Existing offline devices can retain their previously downloaded version. Private source, documentation and databases must stay outside the deployment's public file roots.
- **Other properties.** The adjacent proxy configuration has separate CMS and ad-delivery hosts. External product sites, installed devices, CDN configuration, search indexes and the live mailbox were outside this local verification.
- **Enquiry ownership.** All categories use the existing `MEDIA_NETWORK_NOTIFY_EMAIL` mailbox, with `hello@saasolution.es` as its configured fallback in code. The commercial team should confirm who owns partnership follow-up and approval for access to the private workflows. The local form test used synthetic recipients.
- **Public product listings.** The named hospitality product pages and artwork were withdrawn from this checkout's corporate marketing surfaces. Restoring those listings would require an explicit business decision about which names and descriptions may be public.

## File inventory

Paths are relative to the `marketplace` repository. The entries include moved files at both their former public location and their new internal location.

| File | Change |
| --- | --- |
| `.gitignore` | Modified |
| `app/[slug]/media-network/[[...path]]/page.tsx` | Modified |
| `app/[slug]/media-network/portal/page.tsx` | Added |
| `app/api/media-network/campaigns/route.ts` | Modified |
| `app/api/media-network/channels/route.ts` | Modified |
| `app/api/media-network/enquiries/route.ts` | Added |
| `app/api/media-network/interest/route.ts` | Modified |
| `app/api/media-network/partners/route.ts` | Modified |
| `app/api/media-network/portal/[...path]/route.ts` | Modified |
| `app/api/media-network/workspace/assets/[asset]/route.ts` | Added |
| `app/api/media-network/workspace/resume/route.ts` | Added |
| `app/api/media-network/workspace/session/route.ts` | Added |
| `app/drive/legal-shell.tsx` | Modified |
| `app/drive/page.tsx` | Modified |
| `app/es/media-network/portal/page.tsx` | Modified |
| `app/globals.css` | Modified |
| `app/i18n/corporate-translations.ts` | Added |
| `app/i18n/language-provider.tsx` | Modified |
| `app/i18n/manual-overrides.json` | Modified |
| `app/i18n/translations.json` | Modified |
| `app/layout.tsx` | Modified |
| `app/media-network-player/runtime/route.ts` | Added |
| `app/media-network/admin/page.tsx` | Modified |
| `app/media-network/portal/page.tsx` | Modified |
| `app/media-network/workspace/[lang]/[view]/page.tsx` | Added |
| `app/page.tsx` | Modified |
| `app/sitemap.ts` | Modified |
| `components/media-network/admin-console.tsx` | Modified |
| `components/media-network/enquiry-form.tsx` | Added |
| `components/media-network/home-link.tsx` | Modified |
| `components/media-network/marketplace-checkout.tsx` | Modified |
| `components/media-network/pages.tsx` | Modified |
| `components/media-network/portal-app.tsx` | Modified |
| `components/media-network/portal-entry.tsx` | Added |
| `components/media-network/portal-login.tsx` | Added |
| `components/media-network/private-tool.tsx` | Added |
| `components/media-network/public-home.css` | Added |
| `components/media-network/route-page.tsx` | Modified |
| `components/media-network/staff-login.tsx` | Added |
| `components/site/pages-content.ts` | Modified |
| `components/site/site-shell.tsx` | Modified |
| `docs/media-network/project-assets/hospitalityos.svg` | Added |
| `docs/media-network/project-assets/hospitalitytv.webp` | Added |
| `docs/media-network/public-homepage-audit.md` | Added |
| `eslint.config.mjs` | Modified |
| `lib/media-network/media-network.test.ts` | Modified |
| `lib/media-network/portal-login-copy.ts` | Added |
| `lib/media-network/public-copy.ts` | Added |
| `lib/media-network/routes.ts` | Modified |
| `lib/media-network/store.ts` | Modified |
| `lib/media-network/workspace-access.ts` | Added |
| `next.config.ts` | Modified |
| `package-lock.json` | Modified |
| `package.json` | Modified |
| `players/browser/core.d.ts` | Added |
| `players/browser/core.js` | Added |
| `players/browser/player.js` | Added |
| `public/embed/v1.js` | Modified |
| `public/media-network-player/core.d.ts` | Removed from public path |
| `public/media-network-player/core.js` | Removed from public path |
| `public/media-network-player/index.html` | Modified |
| `public/media-network-player/player.js` | Modified |
| `public/media-network-player/sw.js` | Modified |
| `public/media/fold.webp` | Added |
| `public/media/share.jpg` | Added |
| `public/projects/hospitalityos.svg` | Removed from public path |
| `public/projects/hospitalitytv.webp` | Removed from public path |
| `scripts/build-media-workspace.mjs` | Added |
| `scripts/media-marketplace-accessibility.mjs` | Modified |
| `scripts/media-marketplace-e2e.mjs` | Modified |
| `scripts/media-marketplace-languages.mjs` | Modified |
| `scripts/media-network-e2e.mjs` | Modified |
