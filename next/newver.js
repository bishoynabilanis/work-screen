/* New-version banner. Never reloads by itself. When the page or one of its scripts changes on the server, a small dismissible banner appears.
   Only a tap on the banner text reloads. The check runs every 5 minutes and when the tab comes back to the front, never while the tab is hidden.
   NewVer.create({ fetch, doc, win, urls, ms }) returns { check(), sig() }. NewVer.mount(doc, win) wires the real page. No libraries. */
(function (root) {
  'use strict';
  var TEXT = 'في نسخة جديدة - دوس هنا للتحديث', CLOSE = 'إخفاء';
  function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) { h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; } return h.toString(36) + ':' + s.length; }
  function create(o) {
    var base = null, dismissed = null, shown = null, bar = null, busy = false, self;
    function sig() {
      return Promise.all(o.urls.map(function (u) {
        return o.fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'nv=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.text(); }).then(hash);
      })).then(function (a) { return a.join('|'); });
    }
    function place() { var n = o.doc.querySelector('.nx-bar'), b = n && n.getBoundingClientRect ? n.getBoundingClientRect().bottom : 0; bar.style.top = Math.round((b > 0 && b < 400 ? b : 56) + 8) + 'px'; }
    function show(s) {
      if (shown === s || dismissed === s) { return; }
      shown = s;
      if (!bar) {
        bar = o.doc.createElement('div'); bar.id = 'nvBar'; bar.setAttribute('role', 'status');
        bar.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:40;display:flex;gap:8px;align-items:center;direction:rtl;max-width:94vw;white-space:nowrap';
        var go = o.doc.createElement('button'); go.type = 'button'; go.id = 'nvGo'; go.textContent = TEXT;
        go.style.cssText = 'min-height:48px;padding:0 16px;white-space:nowrap;border-radius:99px;border:1px solid #f4511e;background:#f4511e;color:#1a0a04;font:700 14px system-ui,sans-serif;cursor:pointer';
        go.onclick = function () { o.win.location.reload(); };
        var x = o.doc.createElement('button'); x.type = 'button'; x.id = 'nvX'; x.textContent = CLOSE; x.setAttribute('aria-label', CLOSE);
        x.style.cssText = 'min-height:48px;min-width:48px;padding:0 12px;border-radius:99px;border:1px solid #2b3a5c;background:rgba(14,22,40,.92);color:#f3f6fb;font:700 14px system-ui,sans-serif;cursor:pointer';
        x.onclick = function () { dismissed = shown; bar.hidden = true; };
        if (o.win.addEventListener) { o.win.addEventListener('resize', function () { if (!bar.hidden) { place(); } }); }
        bar.appendChild(go); bar.appendChild(x); o.doc.body.appendChild(bar);
      }
      place(); bar.hidden = false;
    }
    function check() {
      if (o.doc.hidden || busy) { return Promise.resolve(); }
      busy = true;
      return sig().then(function (s) { busy = false; if (base === null) { base = s; return; } if (s !== base) { show(s); } }, function () { busy = false; });
    }
    self = { check: check, sig: sig };
    return self;
  }
  function mount(doc, win) {
    var urls = [win.location.pathname], list = doc.querySelectorAll('script[src]'), i, v = create({ fetch: win.fetch.bind(win), doc: doc, win: win, urls: urls });
    for (i = 0; i < list.length; i++) { var s = list[i].getAttribute('src'); if (s && !/^https?:/.test(s) && !/three\.min/.test(s)) { urls.push(new win.URL(s, win.location.href).pathname); } }
    v.check(); win.setInterval(v.check, 300000); doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { v.check(); } });
    return v;
  }
  root.NewVer = { create: create, mount: mount };
  if (typeof module !== 'undefined') { module.exports = root.NewVer; }
})(typeof window !== 'undefined' ? window : this);
