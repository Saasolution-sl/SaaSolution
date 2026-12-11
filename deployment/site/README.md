# SaaSolution website release

This deployment is prepared for one website instance. It has not been installed on the VPS.
The existing n8n mail transport can remain on the VPS. The included maintenance service
calls the hosted application over its private Docker network, eliminating the Windows/Tailscale dependency.

## Release source and checks

The working checkout uses https://github.com/Saasolution-sl/SaaSolution.git.
The separately supplied sharponit/SaaSolution repository has different history. Do not change
remotes or overwrite either repository to deploy. Review the complete working diff, select
the intended repository and commit a release before building. CI checks lint, tests and build
on pushes to main and pull requests; it does not deploy.

1. Copy .env.example to the ignored .env.production and supply real values.
2. Provide COMPANY_REGISTERED_ADDRESS, COMPANY_TAX_ID and COMPANY_REGISTRY_DETAILS from
   official records. These are build-time values for the static legal page.
3. Configure stable signing and job secrets, scoped staff credentials and the shared mail
   transport. SITE_INQUIRY_EMAIL is the recipient for consultation, ConnectGrid and Edge
   enquiries unless their explicit recipient overrides are set.
4. Set MEDIA_NETWORK_PUBLIC_URL=https://saasolution.es and MEDIA_MARKETPLACE_MODE=off until
   production payments and devices have been separately verified. Do not copy QA records or
   sandbox billing settings into production.
5. For this single-instance package, leave MEDIA_NETWORK_DATABASE_URL blank. The compose
   file mounts a persistent private JSON/upload volume. For multiple instances, use the
   PostgreSQL migration process in docs/media-network/deployment.md instead.
6. Run node --env-file=.env.production scripts/release-check.mjs from the committed checkout.
7. Run npm ci, npm run lint, npm test and npm run build.
8. Build and start with:
   docker compose --env-file .env.production -f deployment/site/compose.yml up -d --build
9. Verify the app on 127.0.0.1:3520 before routing public HTTPS traffic to it.
   Check container health, signup and mailbox delivery, an application, a scanned upload,
   access restrictions and multiple scheduled sweeps. Check backup restoration too.
10. After the hosted scheduler succeeds, deactivate only the n8n local-maintenance workflow
    smLocalMaintenance01. Keep smMailDelivery01 active. Avoid duplicate schedulers.

## Backups and recovery

Back up the media-data Docker volume and keep an encrypted off-host copy. For a consistent
snapshot, stop web and maintenance briefly, archive the volume read-only, then start them again.
Do not use docker compose down -v: that would remove persistent customer records.

Restore into a separate test volume first. Confirm campaign records, uploaded files and the
audit chain before replacing production data. Reapply deletion requests that arrived after
the backup date. Keep the prior application image for rollback; do not roll back customer data
as a substitute for rolling back code.

## Monitoring

Both the app and maintenance container expose Docker health checks. Maintenance becomes
unhealthy if no successful sweep occurs for three minutes. The sweep also has its existing
staff mail alerts. Connect container health, disk usage and backup age to the host's monitoring
system before launch. The app health check alone does not prove that mail delivery or backup
restoration works.

## Still externally dependent

Official company details; the final deployment/repository choice; staff credential handover;
target-host mail delivery and restoration tests; app-store listings and desktop release
binaries; real payment and device validation; booking-completion/CRM integration.

The Drive page now accurately labels unreleased platforms and links to the separate Edge beta.
It does not invent installers, app listings, customer commitments or launch dates.

