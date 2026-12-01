/*!
 * SaaSolution Media Network — website embed v1
 *
 * <div data-mn-placement="plc_…"></div>
 * <script async src="https://saasolution.es/embed/v1.js"></script>
 *
 * Optional attributes on the <div>:  data-lang="es"  (label language; defaults to the page's <html lang>)
 *
 * What it does: asks the Media Network for the ad currently assigned to that placement, shows it with a visible
 * "Sponsored" label, and reports an impression after the ad has been at least 50% visible for 1 second, and a click when it is clicked.
 * What it never does: set or read cookies, use localStorage, fingerprint, read the page, or send anything but the signed one-time
 * tokens it was given. If anything fails, the container simply stays empty. It only works on the domain registered for the placement.
 *
 * Single-page apps can call  window.SaaSolutionMediaNetwork.scan()  after rendering new placement elements.
 */
(function () {
  'use strict';
  if (window.SaaSolutionMediaNetwork) return;

  var script = document.currentScript;
  var base = (function () { try { return new URL(script && script.src ? script.src : location.href).origin; } catch { return ''; } })();
  var API = base + '/api/media-network/web/';
  var VERSION = '1';

  function safeUrl(u) { try { var x = new URL(u, location.href); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } }

  // text/plain keeps the request "simple" (no CORS preflight); the server parses the body as JSON regardless.
  function beacon(payload) {
    try { fetch(API + 'event', { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload) }).catch(function () {}); } catch { /* never break the host page */ }
  }

  function render(host, ad, lang) {
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var wrap = document.createElement('div');
    wrap.setAttribute('style', 'display:inline-block;max-width:100%;font:12px/1.4 system-ui,Arial,sans-serif;color:#555');
    var label = document.createElement('div');
    label.setAttribute('style', 'text-transform:uppercase;letter-spacing:.06em;font-size:10px;margin:0 0 2px;color:#555');
    label.textContent = (ad.sponsoredLabel && (ad.sponsoredLabel[lang] || ad.sponsoredLabel.en)) + (ad.advertiser ? ' · ' + ad.advertiser : '');
    var img = document.createElement('img');
    img.alt = (lang === 'es' ? 'Publicidad de ' : 'Advertisement from ') + (ad.advertiser || '');
    img.src = new URL(ad.creativeUrl, base).href;
    if (ad.width) img.width = ad.width;
    if (ad.height) img.height = ad.height;
    img.setAttribute('style', 'display:block;max-width:100%;height:auto;border:0');
    img.referrerPolicy = 'no-referrer';
    var dest = ad.destinationUrl && safeUrl(ad.destinationUrl);
    var content = img;
    if (dest) {
      var a = document.createElement('a');
      a.href = dest; a.target = '_blank'; a.rel = 'sponsored noopener noreferrer';
      a.appendChild(img); content = a;
      a.addEventListener('click', function () { beacon({ kind: 'click', placementId: ad.placementId, campaignId: ad.campaignId, token: ad.clickToken }); });
    }
    wrap.appendChild(label); wrap.appendChild(content); root.appendChild(wrap);

    // Impression: ≥ 50% visible, tab visible, for one continuous second. Counted once per page view.
    var sent = false; var timer = null;
    function fire() { if (sent) return; sent = true; beacon({ kind: 'impression', placementId: ad.placementId, campaignId: ad.campaignId, token: ad.impressionToken }); }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        var e = entries[entries.length - 1];
        if (e.isIntersecting && e.intersectionRatio >= 0.5 && document.visibilityState === 'visible') { if (!timer && !sent) timer = setTimeout(function () { timer = null; fire(); io.disconnect(); }, 1000); }
        else if (timer) { clearTimeout(timer); timer = null; }
      }, { threshold: [0, 0.5, 1] });
      io.observe(wrap);
    } else { setTimeout(fire, 1500); }
  }

  function load(host) {
    if (host.getAttribute('data-mn-state')) return;
    host.setAttribute('data-mn-state', 'loading');
    var id = host.getAttribute('data-mn-placement');
    var lang = (host.getAttribute('data-lang') || document.documentElement.lang || 'en').slice(0, 2).toLowerCase() === 'es' ? 'es' : 'en';
    if (!id || !/^[\w-]{3,60}$/.test(id)) { host.setAttribute('data-mn-state', 'invalid'); return; }
    fetch(API + 'serve?placement=' + encodeURIComponent(id), { mode: 'cors', credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.ad) { host.setAttribute('data-mn-state', 'empty'); host.hidden = true; return; }
        render(host, j.ad, lang); host.setAttribute('data-mn-state', 'shown');
      })
      .catch(function () { host.setAttribute('data-mn-state', 'error'); host.hidden = true; });
  }

  function scan() { var els = document.querySelectorAll('[data-mn-placement]'); for (var i = 0; i < els.length; i++) load(els[i]); }

  window.SaaSolutionMediaNetwork = { version: VERSION, scan: scan };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();
