/* Keyboard and TV-remote shortcuts for the work screen (WCAG 2.1.1 Keyboard). Keys.mount(doc, win) wires the page; Keys.handle(e, doc) does one key press and returns the action name ('' = not ours).
   Up / Down: the floor above or below (the floor list reads 9 at the top). Left / Right: the previous or next camera view of the Camera list. F: full screen. L: language. Esc: close the open panel.
   Every shortcut clicks the button the user could tap, so it does exactly what the button does. Nothing runs while a text field has focus or the say dialog is open (Esc still closes that dialog),
   with Ctrl, Cmd or Alt held, or on a held-down key (a floor change rebuilds the scene). No libraries, no storage. */
(function (root) {
  'use strict';
  var pi = -1;
  function typing(t) { if (!t || !t.tagName) { return false; } var n = String(t.tagName).toUpperCase(); return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || t.isContentEditable === true; }
  function shown(el) { return !!el && !el.hidden && !(el.getClientRects && el.getClientRects().length === 0); }
  function all(doc, sel) { return [].slice.call(doc.querySelectorAll(sel)); }
  function click(el) { if (el && !el.hidden && !el.disabled) { el.click(); return true; } return false; } /* the camera and full-screen buttons live in a closed list, so only their own hidden / disabled state counts */
  function handle(e, doc) {
    if (!e || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) { return ''; }
    var k = e.key, say = doc.getElementById('sayD'), sayOpen = !!say && !say.hidden;
    if (k === 'Escape' || k === 'Esc') {
      if (sayOpen) { return click(doc.getElementById('sayX')) ? 'close-say' : ''; }
      if (typing(e.target)) { return ''; }
      var open = all(doc, '.nx-pill[aria-pressed="true"], .nx-wait[aria-pressed="true"]').filter(shown)[0];
      if (open) { return click(open) ? 'close-panel' : ''; }
      var vl = doc.getElementById('vwL'); if (shown(vl)) { return click(doc.getElementById('vwT')) ? 'close-views' : ''; }
      return '';
    }
    if (sayOpen || typing(e.target)) { return ''; }
    var a = '';
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      var fl = all(doc, '#fl button[data-n]'); if (!fl.length) { return ''; }
      var cur = -1; fl.forEach(function (b, i) { if (/(^|\s)on(\s|$)/.test(b.className)) { cur = i; } });
      var to = cur < 0 ? (k === 'ArrowUp' ? 0 : fl.length - 1) : Math.max(0, Math.min(fl.length - 1, cur + (k === 'ArrowUp' ? -1 : 1)));
      if (to !== cur && click(fl[to])) { a = k === 'ArrowUp' ? 'floor-up' : 'floor-down'; }
      else { a = 'floor-edge'; }
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      var vs = all(doc, '#vwL button[data-v]'); if (!vs.length) { return ''; }
      pi = (pi + (k === 'ArrowRight' ? 1 : -1) + vs.length) % vs.length;
      if (click(vs[pi])) { a = 'view-' + vs[pi].getAttribute('data-v'); }
    } else if (k === 'f' || k === 'F') { if (click(doc.getElementById('vwFS'))) { a = 'fullscreen'; } }
    else if (k === 'l' || k === 'L') { if (click(doc.getElementById('lgT'))) { a = 'language'; } }
    if (a && e.preventDefault) { e.preventDefault(); }
    return a;
  }
  function label(doc, win) {
    var tr = win.NextLang && win.NextLang.tr ? win.NextLang.tr : function (s) { return s; };
    all(doc, '#fl button[data-n]').forEach(function (b) { b.setAttribute('aria-label', tr('الدور ' + b.getAttribute('data-n'))); b.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown'); });
    [['vwFS', 'f'], ['lgT', 'l']].forEach(function (p) { var b = doc.getElementById(p[0]); if (b) { b.setAttribute('aria-keyshortcuts', p[1].toUpperCase()); } });
  }
  function mount(doc, win) {
    doc.addEventListener('keydown', function (e) { handle(e, doc); });
    label(doc, win);
    var fl = doc.getElementById('fl'); if (fl && win.MutationObserver) { new win.MutationObserver(function () { label(doc, win); }).observe(fl, { childList: true }); }
  }
  var api = { handle: handle, mount: mount, label: label };
  root.Keys = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (root.document && root.document.getElementById) { mount(root.document, root); }
})(typeof self !== 'undefined' ? self : this);
