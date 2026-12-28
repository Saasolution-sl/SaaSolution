# Products overview source audit

Reviewed 13 December 2026. Company pages use unprefixed URLs and the existing seven-language display preference; only consulting has language-prefixed routes. `/products` follows this convention, with a canonical URL and translated browser title/description. Search engines receive the English default; no nonexistent language URLs are advertised.

## Inventory and brand names

The overview combines `lib/company-projects.ts` with `productPages` in `components/site/pages-content.ts`, with Drive represented once (the separate Edge overview was removed at the user’s request). The eight carousel entries remain in their original order with their original visuals and copy. All now link to stable catalogue IDs. HospitalityTV’s outdated image was replaced with the existing dashboard screenshot from its official website. Featured placement is RSViP Online, Delicious Fitness, ConnectGrid, hospitalityOS. The ConnectGrid detail page establishes that spelling; “Connection Grid” remains unchanged in the original carousel/About content.

## Sources and destinations

- RSViP Online: https://rsviponline.com/en/features/ and https://rsviponline.com/en/pricing/ were fetched successfully. Booking/calendar benefits are supported; the official site explicitly offers a subscription and trial. Label: Available.
- Delicious Fitness: https://staging.deliciousfitness.eu and https://staging.deliciousfitness.eu/pricing were fetched successfully. Community recipes, workouts and healthy habits are supported. The professional workspace and integrated client planning are explicitly planned. The repository links to staging; production availability needs confirmation, so no overall status badge is shown. Pricing links to that existing page without reproducing prices.
- ConnectGrid: `/connectgrid` explicitly says in development. Its integration architecture is described as intended, not released. Label: In development. No separate official product website was found. Contact uses SaaSolution email.
- hospitalityOS: https://hospitalityos.es/en explicitly lists live commercial platforms and documents an ecosystem beyond the older repository's hotel website/brand summary. The overview uses the overlapping hospitality/operations positioning, linking the official `#why` section and existing internal detail route. Official contact is `mailto:hello@hospitalityos.es`; no separate pricing/contact page is linked by that site. Label: Available. The older internal detail copy should be reconciled separately.
- HospitalityTV: https://hospitalitytv.es/en, its existing `#dash` feature showcase and https://hospitalitytv.es/en/pricing were inspected. The official HospitalityOS roadmap explicitly lists the commercial platform and Android TV app as available. Label: Available. Internal detail route preserved. Its own navigation links to a nonexistent `#features` anchor, so the verified `#dash` showcase is used instead. Cloud-hosting copy conflicts with its roadmap; the overview makes no cloud availability claim.
- HospitalityOps: https://hospitalityops.es/en has verified `#features`, `#integrations` and `#pricing` sections. The overview links directly to the live pricing section. Its site offers cloud access but describes native mobile apps as prelaunch beta, while HospitalityOS calls the mobile apps available. No blanket availability badge is shown pending reconciliation. Existing internal detail route preserved.
- SaaSolution Drive: `/drive` explicitly calls this a product preview, with production connections and store availability in development. Label: In development. Contact uses SaaSolution email.
- SaaSolution Drive Edge / NAS: `/drive/edge`, `/drive/edge/beta` and `/drive/edge/install` document the guided native Linux beta; other packaging is not presented as released. Label: Beta. Contact uses SaaSolution email.
- Viyra: the user confirmed In development. The sibling SaaSolution catalogue (`../SaaSolution/lib/site.ts`) describes a real-estate client platform for property teams and luxury brokerages, covering inventory, buyer journeys, content operations and international deal coordination. These are described as intended capabilities. Contact uses SaaSolution email; no separate website confirmed.
- NFTicketservice: repository content supports digital ticketing/access/event credentials. Browser verification found https://nfticketservice.com redirecting to `/lander`, a GoDaddy domain auction page. This is not a usable product destination. The overview omits that external link and status; contact uses SaaSolution email. Existing homepage content outside carousel destinations remains untouched.

The web reader could not access RSViP, Delicious Fitness and NFTicketservice initially; direct HTTP and browser inspection resolved those checks. No trial/demo/waitlist action was added without a need to send users through an unverified flow.

## Audiences and relationships

Government discovery is limited to ConnectGrid's explicit public-institution use case. Business discovery reflects professional, enterprise, event or property uses; Delicious Fitness describes its professional workspace as planned. Partners are limited to hospitalityOS and HospitalityOps, whose official sources describe collaborating property, cleaning and maintenance teams. No referral, reseller, affiliate or white-label offer is advertised.

HospitalityTV and HospitalityOps complement the hospitalityOS ecosystem. HospitalityOps explicitly documents Hostfully booking sync, TTLock monitoring and WhatsApp task updates. Additional PMS integrations are explicitly roadmap items. No shared accounts, billing, data, bundle or combined pricing claims were added.

## Assets and remaining confirmations

Existing assets are reused with reserved aspect ratios and honest “product artwork” alt text. The repository does not contain genuine screenshots for every product: RSViP and Drive have marketing artwork, hospitalityOS a network mark, ConnectGrid an existing vector mark, and Viyra a placeholder. HospitalityOps and NFTicketservice have no suitable screenshot. The NFTicketservice carousel asset is a placeholder for a different product and is deliberately not reused on the overview. Obtain approved screenshots for these products; no interfaces were fabricated.

No dedicated Services page exists in the live repository. The services invitation uses `/#contact`; the dedicated Services route still needs to be created in a separate task.

Confirm Delicious Fitness production URL/status, Viyra website, NFTicketservice ownership/destination/status, HospitalityOps mobile availability, and the older hospitalityOS internal description. These gaps do not block catalogue navigation.

## Validation

- Production build and TypeScript check passed; `/products` is prerendered.
- ESLint passed for all files changed by this task. Repository-wide lint remains blocked by pre-existing internal-anchor errors in `app/drive/legal-shell.tsx`, `app/drive/page.tsx` and `components/site/site-shell.tsx`, with existing warnings elsewhere.
- Playwright against the production build verified all 10 unique product sections, requested featured order, all eight actual carousel clicks, initial hash loading, refresh, browser back/forward, filtering without hiding sections, About CTA and active navigation.
- All seven language switches and translated titles passed. Desktop 1440px and mobile 390px/320px had no main-content horizontal overflow; Arabic uses RTL. Reduced motion was verified.
- Axe WCAG A/AA scan of the Products main content: zero violations. Browser page errors: zero. A pre-existing missing favicon.ico request is unrelated to the page.
- All 19 distinct internal/external product destinations returned HTTP 200; fragment targets were checked. Email contacts were validated against published source links, without sending mail.
- Existing About content/layout and carousel markup/CSS were retained; only the requested destinations and shared active state changed. Screenshots and reproducible browser checks are under `output/playwright/` (ignored local artifacts).

## Catalogue corrections

- HospitalityTV now uses the official existing screenshot at https://hospitalitytv.es/images/app-screens/dashboard.webp, saved as `public/projects/hospitalitytv-dashboard.webp`. The screenshot was visually inspected; it shows the current full-screen guest dashboard. Shared carousel metadata uses this corrected asset as well, without changing carousel layout.
- SaaSolution Drive has one overview only. The removed `/products#drive-edge` link still resolves to the retained Drive section; the dedicated `/drive/edge` route is unchanged.
- hospitalityOS, HospitalityTV and HospitalityOps sit consecutively inside a labelled Hospitality applications section, followed by their relationship explanation. Priority featured placement is unchanged.
- Viyra is explicitly In development and explains its intended real-estate use. Six translated dictionaries were updated alongside English.
- The catalogue now has nine canonical product sections; the earlier ten-section validation above describes the initial version.
- Correction validation: production build, TypeScript and targeted lint passed. Browser checks passed for nine sections, the three-product hospitality group, corrected TV image, Viyra status/description, all seven languages, mobile layouts, carousel navigation, accessibility and the legacy Drive Edge anchor.

- At the user’s request, Viyra now displays the earlier real-estate landing-page concept screenshot from `Viyra Realestate/images/screenshots/Viyra.com™-landingpage.png`, copied unchanged to `public/projects/viyra-preview.png`. Its In development status remains visible.

## Production migration

Production source verified as `Saasolution-sl/SaaSolution` main at `35befc4`, deployed by Vercel project `saa-solution`. The original local preview was based on an older checkout. Only Products work was ported to a fresh production checkout; current Media routes, infrastructure, booking destinations, sticky navigation, homepage layout and 2027 support timeline are retained.

The current production carousel has six entries. It retains all six, with shared stable IDs and updated overview destinations. Viyra and NFTicketservice are retained as the additional catalogue overviews reviewed in this task; HospitalityOps comes from the current internal detail inventory. There is one Drive overview. Current production only has a dedicated HospitalityOps detail route; no removed hospitalityOS/TV routes are reintroduced.

At verification, `/about` returned 404 on production. The separate About work on `codex/about-current` is not part of this release; the existing homepage About destination/content are preserved. The historical About/8-carousel-item checks above describe the original preview, not the current release baseline. Product copy, seven translations, hospitality grouping, corrected TV asset and the original smaller Viyra screenshot sizing are retained.
- Production-baseline validation: build passed; lint passed with two existing warnings; 90 tests passed and one was skipped. Playwright verified nine overviews, all six current carousel links, sticky-header clearance, initial/refresh/history anchors, seven languages, 320/390/1440px layouts and zero WCAG A/AA violations in Products main content.

## OSolution DevDesk (added 28 December 2026)

- Label: In development. Copy follows `docs/WEBSITE_PROJECT_PAGE.md` in the OSolution VR project; the page is `/osolution`. No headset test has passed yet, so nothing is described as released.
- The headset in `bear-visor-open`, `headset`, `visor-glass`, `card` and `og` comes from an image made by the seller of the company's headset, used with the seller's permission as reported by the site owner. The text names no headset brand.
- The four travel backgrounds (`scene-*`) are edited Wikimedia Commons photos, CC0 or public domain: `Wizz Air Cabin Interior` (Stephen Johnes), `Interior of DBAG BR 408 004 Apmzf first class 07` (TheFrog001), `Car Back Seat` (Perman6647), `Interior of SV59 CGK at Buchanan Bus Station, 06 May 2013` (Cal Smith). They show the idea; use while travelling is untested.
- The page text and the catalogue entry are in all seven site languages. The translations have not been reviewed by a native speaker.
