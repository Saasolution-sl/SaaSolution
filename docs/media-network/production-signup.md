# Media production signup and automation

Verified on 12 December 2026 at https://saasolution.es.

## Deployed configuration

- Vercel project `saa-solution`, GitHub `Saasolution-sl/SaaSolution`, production branch `main`.
- Dedicated Neon project `saasolution-media-production` (`silent-lab-32547605`), Frankfurt, PostgreSQL 17, database `media_network`. All eight migrations applied. Records and private upload blobs use PostgreSQL, not the ephemeral Vercel filesystem.
- Production connection uses the provider-issued pooled hostname, TLS verification, and a pool limit of two connections per instance. Do not append another `-pooler` suffix to a pooled hostname.
- Signing secret, scheduler secret, database URL, n8n mail secret, and owner credential are encrypted production environment variables in Vercel. Local sandbox settings were not copied wholesale.
- Shared email transport: `https://automation.saasolution.es/webhook/saasolution-media-mail`. Caddy exposes only POST on this specific path, with a 128 KB body limit. The n8n editor remains private. The workflow requires header authentication and acknowledges SMTP acceptance.
- `smMailDelivery01` is active. Email execution payload persistence remains disabled.
- `smProductionMaintenance01` is active and calls the live `/api/media-network/jobs/sweep` every minute with a dedicated credential. `smLocalMaintenance01` is inactive. Production no longer depends on the Windows preview or Tailscale Serve.
- Staff notifications go to `hello@saasolution.es`. Owner access requires the scoped API credential plus a current authenticator code. The private enrollment file is outside version control at `.data/production-setup/owner-access.txt`; enroll it in an authenticator and retain the API credential in a password manager.

## Verification evidence

- Advertiser and partner signup codes delivered to the dedicated QA mailbox and successfully exchanged for secure HttpOnly cookies. No development codes returned by production APIs.
- Used codes rejected; advertiser and partner grants could not load each other's workspace bundles; cross-email draft creation rejected.
- Browser email signup opened the advertiser wizard. Partner form and customer portal rendered from authenticated production sessions.
- Advertiser draft persisted, was verified, and submitted as a quotation request. Staff and customer acknowledgements delivered; the customer portal displayed the submitted campaign.
- Partner application persisted and email verification moved it into review. Staff notification reached the staff mailbox.
- Owner authentication rejected missing MFA and accepted a valid code; protected admin bundle and campaign listing loaded.
- Unauthenticated mail requests returned 403; unauthenticated maintenance requests returned 401. Authorized sweep returned `ok: true` and no failures.
- At the final check, 733 scheduled runs since 09:30 UTC succeeded with no failures. Early setup failures before the database configuration correction remain in the execution history for traceability.
- Only the identified synthetic campaign, application and six verification records were removed after testing; the audit trail was retained.
- PostgreSQL-adapter tests: 73 passed, one skipped, no failures. GitHub CI and Vercel production build passed for `1f4ee94`. Local Windows build attempts hit filesystem junction/readlink errors; the Linux CI and deployed bundle verified the packaging fix.

## Operational boundaries

Signup, requests, portal access and scheduled maintenance are enabled. Paid self-service checkout remains off (`MEDIA_MARKETPLACE_MODE=off`). No live inventory, pricing, payment credentials or fake placements were created. Requests require staff review. Uploaded creatives remain blocked from activation until malware scanning and approval requirements are met; a production scanner has not been configured by this signup deployment.

Neon's configured recovery history is six hours. Longer independent database backup retention remains an operational follow-up; this verification did not perform a restore drill. External Gmail/Outlook inbox placement was not tested; delivery was verified in the owned mail service.

## Maintenance and rollback

Keep the statically discoverable `pg` import and `serverExternalPackages: ['pg']`: ignored dynamic imports omit the driver from Vercel functions. Environment updates require a new deployment; verify its production alias before testing.

For n8n changes, preserve credential references, import the workflow, publish it, and restart n8n when its CLI requests this. Verify scheduled execution status and the sweep response, not only the workflow's active flag. The exported production workflow is in `deployment/n8n/smProductionMaintenance01.json` and contains no credential values.

If signup must be stopped, disable its public entry points and pause the production schedule; retain the database and secrets. Do not restore the old local schedule or point production at local test storage. For application rollback, retain compatible database migrations and keep the PostgreSQL driver packaging fix.
