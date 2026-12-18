// "Put this app on this computer": a one-click Install card for Score Flight Admin and the Pro Shop page.
// Chrome and Edge install with one click (the browser's own Install box). Safari and others get short steps.
// The card shows whenever the page is opened in a browser (not inside the installed app). "Not now" hides it until the next visit.
(function () {
  let deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
  const inProgram = () => /ScoreFlightApp\//.test(navigator.userAgent);   // the downloadable Score Flight program
  const isApp = () => inProgram() || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isPhone = () => /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent);
  const browser = () => {
    const u = navigator.userAgent;
    if (/Edg\//.test(u)) return 'edge';
    if (/Chrome\//.test(u) && !/OPR\//.test(u)) return 'chrome';
    if (/Safari\//.test(u) && !/Chrome\//.test(u)) return 'safari';
    if (/Firefox\//.test(u)) return 'firefox';
    return 'other';
  };
  const mac = /Mac/.test(navigator.platform || navigator.userAgent);
  function steps(name) {
    const b = browser();
    if (b === 'safari') return 'In the menu bar at the top of the screen, click <b>File</b> → <b>Add to Dock…</b> → <b>Add</b>. "' + name + '" will be in your Dock' + (mac ? ' and Applications folder.' : '.');
    // Chrome/Edge only hold back their Install box when the app is already on this computer
    if (b === 'chrome' || b === 'edge') return '✅ ' + name + ' is already installed on this computer. To open it, click <b>Open in app</b> at the right end of the address bar' + (mac ? ', or find it in <b>Launchpad</b>.' : ', or use its icon on the desktop.');
    return 'This browser can\'t install apps. Open this page in <b>Google Chrome</b> or <b>Microsoft Edge</b>, then press Install.';
  }
  const where = name => mac
    ? 'Done! Open <b>' + name + '</b> from your Dock or Applications folder.'
    : 'Done! Open <b>' + name + '</b> from the icon on your desktop or the Start menu.';
  // el: the element to fill; name: the app's name; key: remembers "Not now" / installed on this computer
  // Live site: download the Score Flight program (Mac / Windows), like any software
  const DL = 'https://github.com/TonyMeuse/scoreflightgolf/releases/latest/download/';
  function downloadCard(el, key, small) {
    const win = /Win/.test(navigator.platform || navigator.userAgent);
    const main = win ? ['Download for Windows', 'Score-Flight-Windows-Setup.exe'] : ['Download for Mac', 'Score-Flight-Mac.dmg'];
    const other = win ? ['Mac', 'Score-Flight-Mac.dmg'] : ['Windows', 'Score-Flight-Windows-Setup.exe'];
    const help = win
      ? 'Open <b>Score-Flight-Windows-Setup</b> when it has downloaded. If Windows says "Windows protected your PC", click <b>More info</b> → <b>Run anyway</b>.'
      : 'Open <b>Score-Flight-Mac</b> when it has downloaded and drag <b>Score Flight</b> into <b>Applications</b>.';
    if (small) {   // Admin Setup ('plain') and the Pro Shop pages: app icon, what it is, Download button
      const down = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
      el.innerHTML = '<style>.sfi-box{display:flex;align-items:center;gap:14px;background:#fff;border:1px solid #dfe5e0;border-radius:16px;padding:14px 16px;box-shadow:0 1px 3px rgba(20,50,30,.06)}'
        + '.sfi-box img{width:52px;height:52px;border-radius:12px;flex:none}.sfi-tx{flex:1;min-width:0;line-height:1.3}.sfi-tx b{display:block;font-size:1.05rem}.sfi-tx span{font-size:.9rem;color:#66736a}'
        + '.sfi-dl{display:inline-flex;align-items:center;gap:8px;flex:none;background:#e8f1eb;color:var(--green);font-weight:700;text-decoration:none;border-radius:999px;padding:11px 18px;transition:background .15s}.sfi-dl:hover{background:#d8e8dd}'
        + '.sfi-alt{display:block;text-align:center;margin:10px 0 0;font-size:.9rem;color:#66736a;text-decoration:none}.sfi-alt:hover{color:var(--green)}'
        + '@media(max-width:460px){.sfi-box{flex-wrap:wrap}.sfi-dl{width:100%;justify-content:center}}</style>'
        + '<div class="sfi-box"><img src="program-icon.png" alt=""><div class="sfi-tx"><b>Score Flight for ' + (win ? 'Windows' : 'Mac') + '</b><span>Install it like any program</span></div>'
        + '<a class="sfi-dl sfi-go" href="' + DL + main[1] + '" aria-label="' + main[0] + '">' + down + 'Download</a></div>'
        + '<p class="muted sfi-msg" style="margin:10px 4px 0;font-size:.9rem;display:none">' + help + '</p>'
        + '<a class="sfi-alt" href="' + DL + other[1] + '">Using a ' + (win ? 'Mac' : 'Windows computer') + '? Get that version ›</a>';
      el.querySelector('.sfi-go').addEventListener('click', function () { el.querySelector('.sfi-msg').style.display = ''; });
      return;
    }
    el.innerHTML = '<div class="card" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;border:2px solid var(--green);margin:0 0 4px">'
      + '<div style="flex:1;min-width:220px"><b style="font-size:1.1rem">💻 Get the Score Flight program for this computer</b><br>'
      + '<span class="muted">Install it like any program. It opens Admin or the Pro Shop with one click.</span>'
      + '<div class="sfi-msg muted" style="margin-top:8px;display:none"></div></div>'
      + '<a class="btn sfi-go" style="font-size:1.1rem;padding:12px 22px;text-decoration:none" href="' + DL + main[1] + '">' + main[0] + '</a>'
      + '<button class="btn ghost small sfi-no">Not now</button>'
      + '<div style="width:100%;font-size:.9rem" class="muted">For ' + other[0] + ': <a href="' + DL + other[1] + '">download here</a></div></div>';
    const msg = el.querySelector('.sfi-msg');
    el.querySelector('.sfi-no').onclick = function () { sessionStorage.setItem(key, 'later'); el.innerHTML = ''; };
    el.querySelector('.sfi-go').addEventListener('click', function () {
      msg.innerHTML = win
        ? 'When it has downloaded, open <b>Score-Flight-Windows-Setup</b>. If Windows says "Windows protected your PC", click <b>More info</b> → <b>Run anyway</b>. Score Flight goes on your desktop.'
        : 'When it has downloaded, open <b>Score-Flight-Mac</b> and drag <b>Score Flight</b> into <b>Applications</b>. Then open it from Applications or Launchpad.';
      msg.style.display = '';
    });
  }
  window.sfInstallCard = function (el, name, key, small) {
    if (!el || isApp() || isPhone() || sessionStorage.getItem(key)) { if (el) el.innerHTML = ''; return; }
    if ((window.LEAGUE_CONFIG || {}).live) return downloadCard(el, key, small);
    if (small) { el.innerHTML = ''; return; }   // demo site: no install card on the main menu
    el.innerHTML = '<div class="card" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;border:2px solid var(--green);margin:0 0 4px">'
      + '<div style="flex:1;min-width:220px"><b style="font-size:1.1rem">💻 Put ' + name + ' on this computer</b><br>'
      + '<span class="muted">One click: it opens like a program from your ' + (mac ? 'Dock' : 'desktop') + ', no address to type.</span>'
      + '<div class="sfi-msg" style="margin-top:8px;display:none"></div></div>'
      + '<button class="btn sfi-go" style="font-size:1.1rem;padding:12px 22px">Install</button>'
      + '<button class="btn ghost small sfi-no">Not now</button></div>';
    const msg = el.querySelector('.sfi-msg');
    el.querySelector('.sfi-no').onclick = function () { sessionStorage.setItem(key, 'later'); el.innerHTML = ''; };
    el.querySelector('.sfi-go').onclick = async function () {
      if (deferred) {
        deferred.prompt();
        const r = await deferred.userChoice.catch(() => null); deferred = null;
        if (r && r.outcome === 'accepted') {
          msg.innerHTML = where(name); msg.style.display = '';
          this.remove(); el.querySelector('.sfi-no').textContent = 'Close';
          return;
        }
      }
      msg.innerHTML = steps(name); msg.style.display = '';
    };
  };
})();
