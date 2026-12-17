// "Put this app on this computer": a one-click Install card for Score Flight Admin and the Pro Shop page.
// Chrome and Edge install with one click (the browser's own Install box). Safari and others get short steps.
// The card hides once the app is installed, when it is opened as the installed app, or after "Not now".
(function () {
  let deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
  const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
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
    if (b === 'chrome' || b === 'edge') return 'Click the <b>Install</b> icon at the right end of the address bar (a small screen with an arrow), then <b>Install</b>. Or click the <b>' + (b === 'edge' ? '⋯' : '⋮') + '</b> menu → <b>' + (b === 'edge' ? 'Apps' : 'Cast, save and share') + '</b> → <b>Install</b>.';
    return 'This browser can\'t install apps. Open this page in <b>Google Chrome</b> or <b>Microsoft Edge</b>, then press Install.';
  }
  const where = name => mac
    ? 'Done! Open <b>' + name + '</b> from your Dock or Applications folder.'
    : 'Done! Open <b>' + name + '</b> from the icon on your desktop or the Start menu.';
  // el: the element to fill; name: the app's name; key: remembers "Not now" / installed on this computer
  window.sfInstallCard = function (el, name, key) {
    if (!el || isApp() || isPhone() || localStorage.getItem(key)) { if (el) el.innerHTML = ''; return; }
    el.innerHTML = '<div class="card" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;border:2px solid var(--green);margin:0 0 4px">'
      + '<div style="flex:1;min-width:220px"><b style="font-size:1.1rem">💻 Put ' + name + ' on this computer</b><br>'
      + '<span class="muted">One click: it opens like a program from your ' + (mac ? 'Dock' : 'desktop') + ', no address to type.</span>'
      + '<div class="sfi-msg" style="margin-top:8px;display:none"></div></div>'
      + '<button class="btn sfi-go" style="font-size:1.1rem;padding:12px 22px">Install</button>'
      + '<button class="btn ghost small sfi-no">Not now</button></div>';
    const msg = el.querySelector('.sfi-msg');
    el.querySelector('.sfi-no').onclick = function () { localStorage.setItem(key, 'later'); el.innerHTML = ''; };
    el.querySelector('.sfi-go').onclick = async function () {
      if (deferred) {
        deferred.prompt();
        const r = await deferred.userChoice.catch(() => null); deferred = null;
        if (r && r.outcome === 'accepted') {
          localStorage.setItem(key, 'installed');
          msg.innerHTML = where(name); msg.style.display = '';
          this.remove(); el.querySelector('.sfi-no').textContent = 'Close';
          return;
        }
      }
      msg.innerHTML = steps(name); msg.style.display = '';
    };
  };
  window.addEventListener('appinstalled', function () { document.querySelectorAll('[data-sfi-key]').forEach(function (el) { localStorage.setItem(el.dataset.sfiKey, 'installed'); }); });
})();
