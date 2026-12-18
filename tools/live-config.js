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
// Live site, for now: a "Coming soon" page covers every screen. The small Admin button at the bottom asks for
// the code; the right code opens the real site on that device. (The real lock is the database: only a
// Score Flight owner can create a club. This page just keeps people out of the screens.)
(function(){
  var HASH = '51322a2c28f1deead100a13a92e2269dae3dc4613075f27fd4c49ef73a6df397';   // SHA-256 of the admin code (the code itself is not stored here)
  var KEY = 'sf.gate';
  var EMAIL = 'techmeuse@gmail.com';
  var VIDEO = 'preview.mp4', POSTER = 'preview.jpg';
  if (localStorage.getItem(KEY) === HASH) {
    // Signing out (admin, golfer app, owner page) also locks this device again: back to the Coming Soon page.
    window.addEventListener('load', function(){
      // Small "Lock site" button in the corner (only people with the code ever see it), for pages with no Sign Out.
      var lb = document.createElement('button'); lb.type = 'button'; lb.textContent = '🔒 Back to Coming Soon page';
      lb.title = 'Back to the Coming Soon page on this device';
      lb.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;background:#1d2a20;border:0;color:#fff;border-radius:99px;padding:10px 16px;font-size:.95rem;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer';
      lb.onclick = function(){ localStorage.removeItem(KEY); location.reload(); };
      document.body.appendChild(lb);
      var orig = window.signOut; if (typeof orig !== 'function') return;
      window.signOut = async function(){
        localStorage.removeItem(KEY);
        try { await orig.apply(this, arguments); } catch (e) {}
        location.reload();
      };
    });
    return;
  }
  var G = '#2f6b3a';
  var s = document.createElement('style');
  s.textContent = 'html{visibility:hidden!important;overflow:hidden!important}'
  + '#sfgate{visibility:visible!important;position:fixed;inset:0;z-index:2147483647;overflow-y:auto;background:#f4f6f3;color:#1d2a20;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;line-height:1.5;-webkit-text-size-adjust:100%}'
  + '#sfgate *{box-sizing:border-box}#sfgate h1,#sfgate h2,#sfgate p,#sfgate b,#sfgate span{color:inherit;background:none;text-shadow:none}#sfgate .sfg-card b{white-space:normal}'
  + '#sfgate .sfg-top{background:'+G+';color:#fff;padding:16px 20px;font-weight:700;font-size:1.25rem}'
  + '#sfgate .sfg-wrap{max-width:880px;margin:0 auto;padding:0 20px}'
  + '#sfgate .sfg-hero{text-align:center;padding:44px 0 28px}'
  + '#sfgate .sfg-pill{display:inline-block;background:#e3efe5;color:'+G+';font-weight:700;font-size:.85rem;letter-spacing:.08em;text-transform:uppercase;padding:6px 14px;border-radius:99px}'
  + '#sfgate h1{font-size:clamp(1.9rem,5vw,2.8rem);line-height:1.15;margin:16px 0 12px}'
  + '#sfgate .sfg-lead{font-size:1.15rem;color:#4a5a4e;max-width:620px;margin:0 auto}'
  + '#sfgate video{width:100%;display:block;border-radius:14px;background:#000;box-shadow:0 10px 30px rgba(0,0,0,.15)}'
  + '#sfgate h2{text-align:center;font-size:1.6rem;margin:48px 0 20px}'
  + '#sfgate .sfg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}'
  + '#sfgate .sfg-card{background:#fff;border:1px solid #dfe5e0;border-radius:14px;padding:20px}'
  + '#sfgate .sfg-card b{display:block;font-size:1.1rem;margin-bottom:6px}'
  + '#sfgate .sfg-card span{color:#4a5a4e}'
  + '#sfgate .sfg-contact{text-align:center;background:#fff;border:1px solid #dfe5e0;border-radius:14px;padding:28px 20px;margin:48px 0 0}'
  + '#sfgate .sfg-btn{display:inline-block;background:'+G+';color:#fff;text-decoration:none;font-weight:700;font-size:1.1rem;padding:14px 26px;border-radius:10px;margin-top:8px}'
  + '#sfgate .sfg-foot{display:flex;justify-content:space-between;align-items:center;color:#7a877d;font-size:.85rem;padding:36px 0 28px}'
  + '#sfgate .sfg-adm{background:none;border:1px solid #c9d2cb;color:#7a877d;border-radius:6px;padding:3px 10px;font-size:.8rem;cursor:pointer}'
  + '#sfgate .sfg-code{display:none;position:fixed;inset:0;background:rgba(0,0,0,.45);align-items:center;justify-content:center}'
  + '#sfgate .sfg-code.sfg-on{display:flex}'
  + '#sfgate .sfg-code form{background:#fff;border-radius:14px;padding:22px;display:flex;flex-direction:column;gap:10px;width:250px}'
  + '#sfgate .sfg-code input,#sfgate .sfg-code button{font-size:1.05rem;padding:10px;border-radius:8px;border:1px solid #ccc}'
  + '#sfgate .sfg-code .sfg-go{background:'+G+';color:#fff;border:0}'
  + '#sfgate .sfg-code .sfg-x{background:none;border:0;color:#7a877d;font-size:.9rem}'
  + '#sfgate .sfg-code p{color:#b00;margin:0;min-height:1.2em;font-size:.9rem;text-align:center}';
  document.head.appendChild(s);
  var CARDS = [
    ['🏆 Tournaments', 'Flights, tee times, scorecards and results, with payouts worked out for you.'],
    ['⛳ Weekly leagues', 'Weekly flights, skins and par 3 money, with season money totals.'],
    ['📲 The golfer app', 'Golfers see their tee times, scores, results and winnings on their own phones.'],
    ['🛍️ Pro shop', 'Golfers register for events, and the pro shop sees who is in.'],
    ['🖨️ Ready-to-print sheets', 'Tee sheets, results and a golfer sign-up QR sheet, ready to print.'],
    ['🔔 Results alerts', 'Golfers get a message on their phone when results are posted.']
  ];
  function show(){
    document.title = 'Score Flight – Coming soon';
    var d = document.createElement('div'); d.id = 'sfgate';
    d.innerHTML = '<div class="sfg-top">⛳ Score Flight</div><div class="sfg-wrap">'
      + '<div class="sfg-hero"><span class="sfg-pill">Coming soon</span><h1>Golf tournaments and leagues,<br>made simple.</h1>'
      + '<p class="sfg-lead">Score Flight runs your club’s tournaments and leagues: flights, scores, payouts and results, on your golfers’ phones.</p></div>'
      + '<video controls playsinline preload="metadata" poster="'+POSTER+'"><source src="'+VIDEO+'" type="video/mp4"></video>'
      + '<h2>What’s coming</h2><div class="sfg-grid">'
      + CARDS.map(function(c){ return '<div class="sfg-card"><b>'+c[0]+'</b><span>'+c[1]+'</span></div>'; }).join('')
      + '</div><div class="sfg-contact"><b style="font-size:1.3rem">Interested for your club?</b><br><span style="color:#4a5a4e">Send us an email and we’ll get back to you.</span><br>'
      + '<a class="sfg-btn" href="mailto:'+EMAIL+'?subject=Score%20Flight">✉️ Email us</a></div>'
      + '<div class="sfg-foot"><span>© '+new Date().getFullYear()+' Score Flight</span><button class="sfg-adm" type="button">Admin</button></div></div>'
      + '<div class="sfg-code"><form><b>Admin</b><input type="password" placeholder="Code" autocomplete="off" aria-label="Code"><button class="sfg-go">Enter</button><button type="button" class="sfg-x">Cancel</button><p></p></form></div>';
    document.body.appendChild(d);
    var box = d.querySelector('.sfg-code'), f = box.querySelector('form'), i = f.querySelector('input'), msg = f.querySelector('p');
    d.querySelector('.sfg-adm').onclick = function(){ box.classList.add('sfg-on'); msg.textContent = ''; i.value = ''; i.focus(); };
    f.querySelector('.sfg-x').onclick = function(){ box.classList.remove('sfg-on'); };
    f.onsubmit = function(e){
      e.preventDefault();
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(i.value.trim())).then(function(b){
        var h = Array.from(new Uint8Array(b)).map(function(x){ return x.toString(16).padStart(2,'0'); }).join('');
        if (h === HASH) { localStorage.setItem(KEY, HASH); location.reload(); }   // the code opens the page that was asked for (e.g. a pro shop link)
        else { msg.textContent = 'Wrong code'; i.value = ''; i.focus(); }
      });
    };
    window.addEventListener('load', function(){ document.title = 'Score Flight – Coming soon'; });
  }
  // Visitor counter: one visit per browser per 30 minutes (no names, emails or IP addresses; owner-only totals in Admin).
  try {
    var site = location.hostname.replace(/^www\./, '');
    if (site === 'scoreflightgolf.com' || site === 'scoreflight.ca') {
      var vid = localStorage.getItem('sf.vid');
      if (!vid) { vid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('sf.vid', vid); }
      var C = window.LEAGUE_CONFIG;
      fetch(C.supabaseUrl + '/rest/v1/rpc/log_visit', { method: 'POST', keepalive: true,
        headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ site: site, who: vid }) }).catch(function(){});
    }
  } catch (e) {}
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
