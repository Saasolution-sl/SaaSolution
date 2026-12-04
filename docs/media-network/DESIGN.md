# Media Network — design system (landing redesign)

**Audience:** a director deciding whether to trust SaaSolution with their brand, their venue or their city's screens. They scan fast, distrust
hype, and reward evidence of craft and of honesty.

**Idea: "the network, made visible."** The old page described a network. This one shows it: the hero is a live map of the real channels in their
real status; the middle section shows one creative moving through real surfaces; the status board is the departures-board of what is open, coming
and planned. The honesty that matters commercially (nothing implied to be live) becomes the visual signature, not a footnote.

## Principles
1. **Truthful by construction.** Every status shown comes from the live store. Mock-ups and the sample report are labelled illustrative. No invented metrics, logos or testimonials.
2. **Cinematic, not noisy.** Dark field, one accent, big editorial type. Motion explains (flow = open channel, pulse = coming soon, still dotted = planned); it never decorates.
3. **Two registers.** Night (product, systems) and Paper (principles, commitments) — the single light section signals "this is what we promise".
4. **Accessible first.** WCAG 2.2 AA target: real headings/landmarks, keyboard-reachable map points, focus-visible rings, contrast verified (axe: 0 violations EN/ES), `prefers-reduced-motion` removes all animation and nothing is ever hidden without JavaScript.

## Tokens
| | |
|---|---|
| Night | `#07110f` (bg) · `#0b1815` (surface) · lines `rgba(238,244,240,.16)` |
| Paper | `#f3f1e8` on ink `#10201e` |
| Accent | Lime `#b7f34a` (open/primary) · Amber `#ffd479` (coming soon) · Mint `#7ee0d0` (measured/secondary) |
| Display | **Instrument Serif** (regular + italic) — headlines, big numbers, channel names |
| Text | **Geist** — body and UI |
| Labels | **Geist Mono** — kickers, status, coordinates, legends (uppercase, tracked) |
| Radius | 14 · 24 · 34 px · pill |
| Easing | `cubic-bezier(.2,.7,.1,1)` everywhere |

Fonts are self-hosted by `next/font` at build time (no visitor request to Google).

## Structure of the page
1. **Hero** — three-line serif headline (the last line italic lime), lead, two CTAs, scroll cue, and the **network map** (rings = rollout phases, points = channels in true status, hover/focus card, legend). Channel ticker underneath.
2. **One brief, adapted to every screen** — sticky stage; four statements scroll; the same illustrative poster appears in a hotel TV, a website banner slot, a restaurant board, then the three-number report.
3. **The honest status board** — every channel, phase, status, and what a visitor can do about it.
4. **Principles (paper)** — five commitments, each a large serif statement with a drawn rule.
5. **Start where we live** — Ceuta coordinates, radar ping, time-zone/currency/language facts.
6. **Pick a door** — advertisers vs. partners, then portal sign-in and data-rights request.

## Motion rules
Entrance: headline lines rise from a mask (staggered); sections fade/translate once as they enter. Continuous: link flow on open channels, ripple on open
points, soft pulse on "coming soon", slow ticker, radar ping. Scroll: top progress bar (CSS scroll timeline where supported). All of it is CSS, no animation library.
Reduced motion: every animation and transition is removed; content is fully visible.

## Where things live
`components/media-network/landing/*` (hero-network, scroll-stage, status-board, reveal, landing) · `lib/media-network/home-content.ts` (EN/ES copy) ·
`app/media-network-home.css` (styles; also upgrades the shared header and type for all Media Network pages) · `components/media-network/shell.tsx` (fonts).

## Not done / next
Channel pages, Advertise, Partners and the portal inherit the new header, fonts and type but keep their earlier layouts; bringing them to the same
level (per-channel hero scenes, richer wizard progress) is the natural next step. Real photography of installed screens should replace the drawn mock-ups
only once real installations exist.
