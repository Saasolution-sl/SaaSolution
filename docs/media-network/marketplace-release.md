# Marketplace staging implementation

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

Production activation remains gated by approved terms, verified local tax rules, rates, partner contracts, real inventory, provider mapping and operational acceptance. Record test evidence and residual scope below.

