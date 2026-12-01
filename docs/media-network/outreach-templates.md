# Outreach templates

Source of truth: `lib/media-network/outreach.ts` (`templates`). One template per segment, each in English and Spanish:
hotel (Ceuta, detailed), restaurant, shopping-mall, transport, website, municipality, property-owner, agency, local-advertiser.

How they are used (see `security-privacy.md` for the compliance gate):

1. Staff create a lead (segment, organisation, language, lawful basis, contact preference) in **Admin → Leads**.
2. **Draft from template** fills `{{contact_name}}`, `{{organisation}}`, `{{lawful_basis}}` and a signed `{{unsubscribe_url}}`. Nothing is sent.
3. A reviewer edits and **approves**; an authorised person clicks **Send**, which re-runs the gate and refuses if it fails.

Every template carries the identification footer (SaaSolutions SL, Ceuta, address, commercial-communication notice, the reason
the recipient is being contacted, one-click unsubscribe). Templates never quote prices or revenue percentages and say plainly
that the network is in a pilot phase and that nothing is connected without a technical check and a signed agreement.

## Hotel outreach — Ceuta (English)

> Subject: A guest-TV channel for {{organisation}}: HospitalityTV and local advertising
>
> Hello {{contact_name}},
>
> I am writing from SaaSolution, a technology company based in Ceuta, about {{organisation}}.
>
> HospitalityTV is our guest-television platform for hotels. We are now opening SaaSolution Media Network, which lets a hotel choose to:
> • Promote its own services on guest screens — restaurant, spa, excursions, events — with content you control.
> • Host local advertising from Ceuta businesses, with you deciding which categories may and may not appear.
> • Explore, if it interests you, a revenue-sharing arrangement. Terms are agreed individually and in writing; we are not quoting figures here.
>
> To be clear about where we are: the network is in its first phase and we are inviting a small number of hotels to take part in a pilot. No hotel is connected without a technical check of its TVs and a signed agreement.
>
> Would a 20-minute call or a demonstration be of interest?
> — footer (sender identification, commercial notice, reason for contact, unsubscribe link)

The Spanish version is the same message in Spanish (`es` in `outreach.ts`). Landing pages to link from outreach:
`/media-network/hotel-tv`, `/es/media-network/hotel-tv`, `/media-network/partners?industry=hotel`.
