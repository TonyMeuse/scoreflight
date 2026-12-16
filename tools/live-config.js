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
