# Signup and automation verification

**Production update (12 December 2026):** Signup and scheduled maintenance are now live. See [production setup and verification](production-signup.md). The local configuration below is historical; its maintenance workflow is disabled.

Verified on 5 December 2026 against the local site at http://127.0.0.1:3517 and the existing ca-n8n installation on the VPS.

## Customer journey

The public business and partnership links now open localized email verification pages. The portal also offers both entry points. A successful code exchange issues an eight-hour HttpOnly onboarding cookie bound to the verified email and the requested form. The existing advertiser wizard and partner application then handle the request.

Anonymous visitors cannot load operational JavaScript. An onboarding cookie opens its requested form and the protected channel directory. It does not grant staff access, access to the other signup form, or access to existing customer records. Campaign creation and partner submission enforce the verified email. Existing customer sign-in and staff approval remain part of the existing workflow.

This corrects the earlier confidentiality redesign, which preserved the implementation but blocked first-time visitors from using it.

## Installed n8n workflows

- `smMailDelivery01`, “SaaSolution Media · Verification and notifications”, is published. The application calls its authenticated webhook. The workflow sends through the dedicated `media-automation@saasolution.es` SMTP account and acknowledges only after SMTP accepts the message.
- `smLocalMaintenance01`, “SaaSolution Media · Local maintenance every minute”, is published. Its authenticated HTTP node invokes the local backend's sweep route once per minute. That route runs scanning, lifecycle changes, retention, device health and marketplace operations when enabled.

The mailbox was created for this integration. SMTP and webhook credentials are stored in n8n's encrypted credential store. The local webhook URL and secret are in the ignored `.env.local`. Exported workflow files contain credential references and no passwords. Mail execution payload persistence is disabled to avoid retaining verification codes in workflow history.

The existing ca-n8n container was restarted to apply CLI publication. Both new workflows use the existing installation.

## Local connection

Tailscale Serve forwards tailnet port 3518 to the local preview on port 3517. The scheduled endpoint is:

`http://desktop-7ot080f.tail3205aa.ts.net:3518/api/media-network/jobs/sweep`

The hostname is required by Tailscale Serve. Requests to the tailnet IP returned 404 during setup. The corrected hostname produced successful scheduled executions.

The preview uses isolated JSON records and sends staff notifications to the dedicated automation mailbox during testing. The preview runner is in the existing temporary QA directory. The regular project development command uses the project's normal environment.

Maintenance depends on this Windows computer, its local server and Tailscale being online. A permanent hosted backend is a separate deployment. Before stopping the local preview for an extended period, deactivate the local-maintenance workflow in n8n. The mail workflow remains useful independently of this local callback.

To remove the local proxy after deactivating maintenance, run `tailscale serve --http=3518 off`.

## Evidence

- Real browser signup succeeded for advertiser and partner intents.
- Codes sent through n8n were read from the dedicated mailbox and used to complete signup.
- Advertiser signup created a persisted campaign draft.
- Partner signup created an application, verified its email, and delivered its staff notification.
- Codes could not be reused or exchanged for the other signup intent.
- Cross-email campaign creation was rejected. The other form and staff access remained restricted.
- All seven localized signup pages rendered at 320px without horizontal overflow.
- An unauthenticated n8n webhook request returned 403.
- Scheduled maintenance succeeded with trigger-mode executions, including 46791, 47437, 47440 and 47442. The last three started on successive minutes.
- The existing full test run passed 87 tests with one skip. After adding onboarding regressions, the domain suite passed 61 tests with one skip.
- Production build and type checking passed. Lint had no errors and two existing unrelated warnings.

SMTP acceptance and mailbox delivery were tested with the dedicated account. Delivery to third-party inbox providers has not been tested.

## Changed areas

Signup route and copy, public and portal entry links, language routing, scoped onboarding grants, the existing portal API, email prefill in both forms, the n8n mail transport, scheduled maintenance, onboarding regression tests and the two workflow exports.



## Whole-site audit follow-up

Consultation and ConnectGrid now submit through the consultation API, with the authenticated
shared mail workflow as the fallback when their own SMTP host is not set. Edge beta uses the
same fallback and now accepts the current same-origin localhost development port.
Public forms refuse to report success through the development-only in-memory outbox.

Local verification confirmed consultation and Edge submissions and their confirmations in
the dedicated test mailbox. ConnectGrid also completed through its browser form. The
translation layer now preserves React text updates, including Sending and Inquiry sent.

The re-audit covered 51 routes: all returned 200, no automated WCAG A/AA violations were
reported, and none overflowed at 320px or 390px. This is not a full manual accessibility
certification. Production deployment remains separate.
