const pairing = new URLSearchParams(location.hash.slice(1));
let stored = '';
try { stored = JSON.parse(localStorage.getItem('mnp.token') || '""'); } catch { /* unavailable storage */ }
const token = pairing.get('token') || stored;
const show = text => {
  document.getElementById('notice-text').textContent = text;
  document.getElementById('notice').style.display = 'grid';
};
async function start() {
  if (pairing.has('reset')) {
    for (const key of ['token','key','manifest','queue','offset','lastServerTime']) localStorage.removeItem('mnp.' + key);
    await Promise.all(['mn-media-v1','mn-player-shell-v1','mn-player-shell-v2'].map(key => caches.delete(key)));
    history.replaceState(null,'',location.pathname + location.search);
    if (!pairing.get('token')) {show('Access required.'); return;}
    location.hash = new URLSearchParams({token:pairing.get('token'),key:pairing.get('key') ?? ''}).toString();
  }
  if (!token) {show('Access required.'); return;}
  try {
    const result = await fetch('./runtime',{method:'POST',headers:{Authorization:'Bearer ' + token},cache:'no-store',referrerPolicy:'no-referrer'});
    if (!result.ok) { show('Access required.'); return; }
  } catch { /* An already paired device can start its cached module while offline. */ }
  try { await import('./runtime'); } catch { show('Unable to connect.'); }
}
void start();
