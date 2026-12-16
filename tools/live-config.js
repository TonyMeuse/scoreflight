// LIVE site (scoreflightgolf.com). tools/deploy-live.sh copies this over config.js on the live site only.
// The demo (tonymeuse.github.io/scoreflight) keeps the normal config.js.
window.LEAGUE_CONFIG = {
  supabaseUrl: 'https://ptidahqspeydmsjetvzl.supabase.co',
  supabaseAnonKey: 'sb_publishable_8AdtDszQMbgO7jVh8NRCyg_h2XzmqQ6',
  vapidPublicKey: '',   // golfer alerts: not set up on the live site yet
  live: true
};
// Live site: no test buttons anywhere (fill test scores, add test golfers/players, remove test ...).
(function(){ var s=document.createElement('style');
  s.textContent='[onclick*="Test"]{display:none!important}';
  document.head.appendChild(s); })();
// Live site, for now: every page is blank except a code box. The right code opens it on this device.
// (The real lock is the database: only a Score Flight owner can create a club. This just keeps people out of the screens.)
(function(){
  var HASH = '51322a2c28f1deead100a13a92e2269dae3dc4613075f27fd4c49ef73a6df397';   // SHA-256 of the code (the code itself is not stored here)
  var KEY = 'sf.gate';
  if (localStorage.getItem(KEY) === HASH) return;
  var s = document.createElement('style');
  s.textContent = 'html{visibility:hidden!important}#sfgate{visibility:visible!important;position:fixed;inset:0;z-index:2147483647;background:#fff;display:flex;align-items:center;justify-content:center;font-family:-apple-system,system-ui,sans-serif}'
    + '#sfgate form{display:flex;flex-direction:column;gap:10px;width:220px}#sfgate input,#sfgate button{font-size:1.1rem;padding:10px;border-radius:8px;border:1px solid #ccc}#sfgate button{background:#2f6b3a;color:#fff;border:0}#sfgate p{color:#b00;margin:0;min-height:1.2em;font-size:.9rem;text-align:center}';
  document.head.appendChild(s);
  function show(){
    var d = document.createElement('div'); d.id = 'sfgate';
    d.innerHTML = '<form><input type="password" placeholder="Code" autocomplete="off" aria-label="Code"><button>Enter</button><p></p></form>';
    document.body.appendChild(d);
    var f = d.querySelector('form'), i = d.querySelector('input'), msg = d.querySelector('p');
    i.focus();
    f.onsubmit = function(e){
      e.preventDefault();
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(i.value.trim())).then(function(b){
        var h = Array.from(new Uint8Array(b)).map(function(x){ return x.toString(16).padStart(2,'0'); }).join('');
        if (h === HASH) { localStorage.setItem(KEY, HASH); location.reload(); }
        else { msg.textContent = 'Wrong code'; i.value = ''; i.focus(); }
      });
    };
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
