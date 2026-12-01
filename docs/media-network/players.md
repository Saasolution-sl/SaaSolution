# Players and website embed

Three ways ads reach people. All of them take their instructions from the same signed, lease-bounded manifest or serve endpoint, so
the rules (approval, scan, permissions, hours, revocation) are enforced in one place — the server — and obeyed by every client.

| Client | Files | For |
|---|---|---|
| **Browser signage player** | `public/media-network-player/` | any screen that can run a modern browser: Android TV browsers/WebViews, kiosk Chrome/Edge, signage PCs, Raspberry Pi |
| **Android TV app** (thin shell) | `players/android-tv/` | TVs where you want a real app: starts on boot, stays awake, cannot be navigated away |
| **Website embed** | `public/embed/v1.js` | partner websites |

---

## 1. Browser signage player

URL: `https://<site>/media-network-player/index.html` (must be the same origin as the API; it ships with a locked-down CSP).

**Pair a screen.** Admin console → Inventory → select a screen whose adapter is *android-tv-player* or *browser-signage-player* → **Pair screen**. Open the link (or scan the QR code) on that screen once. The link's `#token=…&key=…` part is the screen's credentials; it
is never sent to a server, and the player removes it from the address bar and stores it in the browser. Pairing again issues new
credentials and **immediately disconnects** the previous player, which is also how you revoke a lost or stolen screen. `#reset` forgets
the pairing; `?debug` shows a status line.

**What it does**

1. **Sync** every minute (backs off to 5 min while offline). The manifest signature (HMAC-SHA-256, per-screen key) is **verified**; a
   manifest that fails is ignored and the previous one keeps governing.
2. **Cache** every creative in the Cache API; only fully stored media is ever played ("no stream-and-hope"). Creatives that leave the manifest are deleted.
3. **Play** an item only if *all* of these hold (`core.js → isPlayable`): not revoked · started · `now < min(item.validUntil, manifest.leaseExpiresAt)` ·
   inside its hour windows in the placement's time zone · media cached · image or MP4.
4. **Rotate** by smooth weighted round-robin where share = `frequency weight × campaign priority`; nothing is starved and a heavy campaign is interleaved rather than bunched. Stills stay up for the placement's share of its loop (5–30 s); videos play to their end.
5. **Prove**: each *completed* item becomes a verified playback `{placementId, campaignId, creativeId, at}`, kept in a persistent queue and uploaded in batches of 200 with exponential backoff. The server accepts only plays from that screen's own placements, for assigned campaigns, inside the campaign window. An item interrupted by the end of its lease, a revocation or the end of its hours is **not** counted.
6. **Clock**: all decisions use server time (from `manifest.generatedAt`), so a wrong device clock cannot stretch a lease.
7. **Offline**: it keeps playing the stored manifest until the lease or the campaign ends, whichever is first (default lease 12 h; `MEDIA_NETWORK_LEASE_HOURS`), then shows black. A service worker keeps the player itself available so a reboot or reload while offline still starts it. Emergency suspension reaches online screens within a minute and offline screens at lease end.
8. Housekeeping: wake lock, full-screen on first click, daily self-refresh, hidden cursor, `object-fit: contain` (any orientation).

Kiosk tips (Chrome/Chromium): `--kiosk --autoplay-policy=no-user-gesture-required --noerrdialogs --disable-session-crashed-bubble <url>`.

**Tested** in a real browser: pairing; signature verification; media caching; display; proof-of-play upload and server acceptance; keeps playing after
the server was stopped; **reload with the server down** (service worker); queued plays uploaded on reconnect. Unit tests cover the rules and prove the
player accepts the *real* server signature and rejects tampering, and that its hour-window logic matches the server's on 600 random cases.
**Not tested:** real signage hardware, long-duration soak, MP4 playback on target TVs, memory behaviour of large videos (they are held in memory while playing; keep videos short, ≤ 30 s as the channel specs say).

## 2. Android TV app

`players/android-tv/` — a deliberately small Kotlin shell (about 100 lines) around the browser player: full-screen WebView restricted to the player's
own host, screen kept awake, autoplay allowed, Back key ignored, rebuilds itself if the renderer is killed, starts on boot, declares the Home category so it can
be the device's default launcher. **All logic stays in the web player**, so there is one implementation to audit.

> **Not built or run by this repository's tooling** (no Android SDK here). Open `players/android-tv` in Android Studio (or `gradlew assembleRelease`),
> test on your actual TVs, and sign the release with your own key. Expect to adjust SDK/AGP versions.

Build for your site: `./gradlew assembleRelease -PmnPlayerUrl=https://saasolution.es/media-network-player/index.html`.
Pair over ADB/MDM (TV remotes are poor at typing): `adb shell am start -a android.intent.action.VIEW -d "mnplayer://pair?token=…&key=…"` — get the values
from the Pair screen link. Kiosk reliability: set the app as the default Home app, or provision it as a device-owner/lock-task app through your MDM; Android 10+ often
blocks background starts after boot otherwise. Hotel TVs that cannot install apps can run the browser player in their built-in browser or through HospitalityTV where the
hotel has opted in.

## 3. Website embed

```html
<div data-mn-placement="PLC_ID"></div>
<script async src="https://saasolution.es/embed/v1.js"></script>
```

* One `<div data-mn-placement>` per ad slot; optional `data-lang="es"` for the label (defaults to the page's `<html lang>`).
* The script loads the current ad, shows it with a visible **Sponsored · advertiser** label (inside a shadow root, so page CSS cannot hide or restyle it), links with `rel="sponsored noopener noreferrer"`, and reports an **impression after ≥ 50 % of the ad has been visible in a visible tab for 1 second** and a **click** on click.
* If anything is wrong — no ad, wrong domain, error — the container stays empty (`hidden`). It never throws into the host page.
* Single-page apps: call `window.SaaSolutionMediaNetwork.scan()` after rendering new slots.
* **Versioning:** `/embed/v1.js` is cacheable for an hour and will only receive compatible changes; breaking changes ship as `/embed/v2.js`.
* **Publisher CSP**, if you use one: `script-src https://saasolution.es; connect-src https://saasolution.es; img-src https://saasolution.es`.
* **Registered domain:** the placement's screen must have its `domain` set (Admin console → Inventory → select the website's location → **Add screen / website** → “A website”, then enter the bare domain; the form rejects `https://…`, paths, ports and wildcards). Only that domain
  (and its `www.` form — not other subdomains) can request or measure ads; a request without a matching `Origin` gets nothing. A website placement with no domain serves nothing.
* **Server-side rules applied on every request:** placement status/permissions, campaign `active`, the partner's category policy, the placement's opening hours *and* the advertiser's preferred hours.
* **Privacy:** no cookies, no `localStorage`, no fingerprinting, no IP storage, no cross-site identifiers. The only things sent are the placement id and one-time signed tokens. Because nothing is stored on or read from the visitor's device, we do not expect the ePrivacy cookie-consent rules to be triggered by the script itself — **confirm with counsel**, and note that the *advertiser's* destination site is a separate matter.
* **Measured:** impressions and clicks are `measured_impression` / `click` events — never added to verified playbacks or estimated audience.

**Tested** cross-origin in a real browser (test publisher on another port): ad renders; label and link attributes; no cookies or storage; invalid placement hides; impression counted only when the tab is visible
(a hidden tab correctly counted nothing); click counted; an unregistered host (`127.0.0.1` vs `localhost`) receives no ad. API-level checks (`scripts/media-network-e2e.mjs`) cover wrong origin, subdomain, missing `Origin`, token replay, cross-purpose tokens, forged tokens, preflight, and suspension.
**Not tested:** other browsers, ad blockers (they will block it — nothing to do), and very old browsers (needs `fetch`, shadow DOM is optional).
