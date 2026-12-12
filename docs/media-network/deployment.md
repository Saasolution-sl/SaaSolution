# Deployment, operations and rollback

For the deployed Vercel/Neon/n8n configuration and live verification evidence, see [production signup](production-signup.md).

## Storage choice (read first)

* **PostgreSQL (recommended; required for serverless or more than one instance).** Create an empty database and a role for the app
  (preferably not the table owner, so row-level security applies). Set `MEDIA_NETWORK_DATABASE_URL` (TLS is on by default).
  Apply the schema: `node scripts/media-network-migrate.mjs --dry-run`, then without `--dry-run` (idempotent, tracked in `mn_migrations`).
  The database must be **separate** from Ceuta Contigo's and any other platform's — do not reuse their server credentials.
* **JSON file** (no `MEDIA_NETWORK_DATABASE_URL`): needs a persistent single-writer disk (`MEDIA_NETWORK_DATA_DIR`) and a single instance.
  Not suitable for ephemeral serverless filesystems.

Moving from JSON to PostgreSQL later: stop the app, back up the data folder, run `migrate`, then
`MEDIA_NETWORK_DATABASE_URL=… node scripts/media-network-import-json.mjs <data-dir>` (refuses to run into a non-empty database; copies
records and uploaded files), start with `MEDIA_NETWORK_DATABASE_URL` set, check Admin → Audit, and keep the old folder until satisfied.
Audit entries written before the hash encoding was made canonical will show the chain as broken after import; for pre-release test data,
start the database fresh instead of importing.

## First deployment (Phase 1)

1. Provision storage: either the database (above) or, for the JSON adapter, a data directory (`chmod 700`, owned by the app user, outside the web root) set as `MEDIA_NETWORK_DATA_DIR`.
2. Set secrets in the host's secret store (never in the repo): `MEDIA_NETWORK_SIGNING_SECRET` (≥ 32 random chars),
   `MEDIA_NETWORK_JOB_SECRET`, `MEDIA_NETWORK_SMTP_*`, `MEDIA_NETWORK_FROM_EMAIL`, `MEDIA_NETWORK_CLAMD_HOST` (see `.env.example`).
3. Create credentials: `node scripts/media-network-credential.mjs --role super_admin --name "<person>"`. Give the printed
   secret to that person once, enrol the authenticator secret in their app, put the JSON entry in `MEDIA_NETWORK_CREDENTIALS`.
   Create at least two super-admins and a separate finance and reviewer credential. Administrative roles **must** pass TOTP in production.
4. Run ClamAV (`clamd`) reachable from the app. Without it every upload stays `pending_scan` and nothing can be approved or shown (fail-closed).
5. Schedule the sweep every minute: `curl -fsS -X POST -H "Authorization: Bearer $MEDIA_NETWORK_JOB_SECRET" https://saasolution.es/api/media-network/jobs/sweep` (a non-200 response means a step failed after retries and an alert e-mail was attempted).
6. `npm ci && npm test && npm run build && npm start`.
7. Smoke test in the browser: `/media-network`, `/es/media-network`, submit a test campaign with a test address, sign in to `/media-network/admin`.
8. Leave every channel at its default status. Open a channel from the console only when its venues, hardware, agreements and
   (for public infrastructure) permits are in place.

Do **not** run `scripts/media-network-e2e.mjs` or seed demonstration data on production.

## Portals

No new configuration. Portal sign-in codes and notification e-mails use the same `MEDIA_NETWORK_SMTP_*` settings, and sessions are signed with
`MEDIA_NETWORK_SIGNING_SECRET` — **rotating that secret signs everyone out**. Apply migration `0003_portals.sql` (adds
`campaigns.paused_by_advertiser` and `placements.partner_hold`) before deploying this version to a PostgreSQL database; the JSON adapter needs nothing.
Partners can only sign in after staff approve their application (**Admin → Partners → approved**) and create their locations, screens and placements.

## Players and embed

No new configuration or migration. The static files live in `public/` (`/media-network-player/*`, `/embed/v1.js`) and are served by the app with the headers set in `next.config.ts`
(player: `no-cache` + strict CSP; embed: cacheable 1 h, CORS `*`). If a CDN fronts the site, **do not cache `/media-network-player/*`** beyond revalidation and
**do not cache `/api/media-network/*`**; keep `Vary: Origin` on the web endpoints. Pair screens from Admin → Inventory → Pair screen. To onboard a website, create its screen with
`kind: "website"`, `adapter: "website-tag"` and the exact `domain`, add a placement and give the publisher the two-line snippet from `players.md`. Build the Android shell yourself (see `players/android-tv`).

## Phased activation with feature flags

Channel status *is* the feature flag and needs no deployment: Phase 1 websites → `coming_soon` then `pilot` once a publisher is
onboarded; Phase 2 `hotel-tv`, `restaurants` → `pilot`; Phase 3 `shopping-malls`, `media-columns`, `led-boards`; Phase 4
`bus-stops`, `terminals` (permissions enforced by the console); Phase 5 add cities/countries as inventory and translations.
The public site and backend deploy independently: pages read status through the same store, and the API is versioned by path.

## Backup and restore

PostgreSQL: use the provider's point-in-time recovery or a daily encrypted `pg_dump` of the Media Network database (uploads live in
the `blobs` table, so one dump covers everything), stored separately; test restores quarterly. JSON adapter: back up
`MEDIA_NETWORK_DATA_DIR` (`db.json` + `uploads/`); `db.json` is replaced atomically so a file copy is consistent.

Restore: stop the app → restore the database/directory → start → open Admin → Audit and confirm "Hash chain: intact" → run the sweep
once. Because the sweep is idempotent it re-derives campaign states from the restored data and the current time. Honour
erasure requests received after the backup date again (re-run `privacy/erase` for them) so an erased person is never revived.

## Rollback

* **Code:** redeploy the previous build. Data is forward-compatible (new fields are optional).
* **Emergency stop without code changes:** set every channel to `disabled` in the console (immediate), or set
  `MEDIA_NETWORK_KILL_SWITCH=1` and restart. Screens drop ads at their next sync or lease end; suspend individual campaigns with
  `POST campaigns/:id/suspend` for an immediate revocation.
* **Remove the division:** see "Integrations and replaceability" in `README.md`.
* **Database migrations:** additive; there is no automatic rollback. Take a backup first; `0001` ends with its rollback note and `0002` is undone with `drop table blobs`. Unsetting `MEDIA_NETWORK_DATABASE_URL` switches back to the JSON adapter, but data written to PostgreSQL does not flow back.

## Monitoring

Watch: non-200 from the sweep; e-mails "[Media Network] Job failure / Screens offline"; the Audit tab chain status; disk usage
of the data directory/database; SMTP delivery failures (submissions still persist and appear in the console). Device offline threshold:
`MEDIA_NETWORK_DEVICE_STALE_MINUTES` (30).

## Website release package

For the prepared single-instance container deployment, shared form mail transport, and release gate, see deployment/site/README.md. Run npm run release:check to list missing configuration without printing secrets. The package is not deployed automatically.
