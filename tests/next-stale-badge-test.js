/* Stale-status badge test. Run: node tests/next-stale-badge-test.js   (STALE_BAD=1..7 must FAIL)
   When feed.updated is older than 2 h (or missing) the status strip gets an orange dot and a fixed sentence with a number only
   (AR "الحالة متوقفة من N ساعة", EN "Status paused for N h"). It is rebuilt on every update, so a fresh feed.updated removes it.
   The feed is injected here (3 h old, then fresh); the live feed.json is never read.
   BAD: 1 badge always shown  2 threshold is 20 h, not 2 h  3 N is in minutes, not hours  4 no English rule  5 the strip is not rebuilt, so an old badge stays
        6 a missing updated prints NaN instead of the number-free sentence  7 the counts stay next to the badge (third line on the credit) */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.STALE_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var ui = fs.readFileSync(path.join(root, 'next/ui.js'), 'utf8'), lang = fs.readFileSync(path.join(root, 'next/lang.js'), 'utf8'), css = fs.readFileSync(path.join(root, 'next/ui.css'), 'utf8');
if (bad === '1') { ui = rep(ui, 'if (!upd || nowMs - upd > 7200000) {', 'if (true) {'); }
if (bad === '2') { ui = rep(ui, 'nowMs - upd > 7200000', 'nowMs - upd > 72000000'); }
if (bad === '3') { ui = rep(ui, 'Math.floor((nowMs - upd) / 3600000)', 'Math.floor((nowMs - upd) / 60000)'); }
if (bad === '4') { lang = rep(lang, "return 'Status paused for ' + m[1] + ' h';", "return m[0];"); }
if (bad === '5') { ui = rep(ui, 'strip.textContent = C.stripText(', 'if (!strip.firstChild) strip.textContent = C.stripText('); }
if (bad === '7') { ui = rep(ui, "strip.textContent = ''; strip.appendChild(stEl);", 'strip.appendChild(stEl);'); }
if (bad === '6') { ui = rep(ui, "upd ? 'الحالة متوقفة من '", "true ? 'الحالة متوقفة من '"); }
function El(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this._text = ''; this.className = ''; this.hidden = false; this.listeners = {}; }
Object.defineProperty(El.prototype, 'textContent', { get: function () { return this._text + this.children.map(function (c) { return c.textContent; }).join(''); }, set: function (v) { this._text = String(v == null ? '' : v); this.children = []; } });
Object.defineProperty(El.prototype, 'firstChild', { get: function () { return this.children[0] || null; } });
El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; if (k === 'hidden') { this.hidden = true; } };
El.prototype.getAttribute = function (k) { return k in this.attrs ? this.attrs[k] : null; };
El.prototype.removeAttribute = function (k) { delete this.attrs[k]; if (k === 'hidden') { this.hidden = false; } };
El.prototype.appendChild = function (c) { c.parent = this; this.children.push(c); return c; };
El.prototype.insertBefore = function (c, ref) { var i = this.children.indexOf(ref); this.children.splice(i < 0 ? 0 : i, 0, c); return c; };
El.prototype.addEventListener = function () {};
function flat(e, out) { out = out || []; out.push(e); e.children.forEach(function (c) { flat(c, out); }); return out; }
var core = { exports: {} }; new Function('module', 'self', fs.readFileSync(path.join(root, 'next/ui-core.js'), 'utf8'))(core, undefined);
var L = new Function('module', 'window', lang + '; return module.exports;')({ exports: {} }, undefined);
var NOW = Date.parse('2026-12-07T12:00:00Z');
var FEED = { assistant: { name: 'ريم', title: 'المديرة' }, departments: [{ id: 'trend', name: 'قسم تريند', floor: 1 }], tasks: [], handoffs: [], staff: [{ id: 'a', name: 'سلمى', title: 'كاتبة', dept: 'trend', state: 'running', time: '2026-12-07T11:00:00Z' }] };
function run(langName) {
  var host = new El('div'), doc = { createElement: function (t) { return new El(t); } };
  var world = { document: doc, NextUICore: core.exports, NextLang: langName === 'en' ? L : { tr: function (s) { return s; }, learn: function () {} }, addEventListener: function () {}, Office3D: {} };
  new Function('self', 'window', 'document', ui)(world, world, doc);
  var u = world.NextUI.mount(host, { feed: JSON.parse(JSON.stringify(FEED)), now: NOW });
  function badge() { return flat(host).filter(function (e) { return e.className === 'nx-stale'; }); }
  function dots() { return flat(host).filter(function (e) { return e.className === 'nx-stale-dot'; }); }
  function feedAt(t) { var f = JSON.parse(JSON.stringify(FEED)); if (t) { f.updated = new Date(t).toISOString(); } return f; }
  function strip() { return flat(host).filter(function (e) { return e.className === 'nx-also'; })[0].textContent; }
  var out = {};
  u.update(feedAt(NOW - 3 * 3600000 - 600000)); out.oldTxt = strip(); out.old = { b: badge().map(function (e) { return e.textContent + '|' + e.getAttribute('aria-label') + '|' + e.getAttribute('role'); }), d: dots().length };
  u.update(feedAt(NOW - 30 * 60000)); out.freshTxt = strip(); out.fresh = { b: badge().length, d: dots().length };
  u.update(feedAt(NOW - 7200000 - 1000)); out.edge = badge().length;
  u.update(feedAt(NOW - 7200000)); out.edgeOk = badge().length;
  u.update(feedAt(0)); out.missing = badge().map(function (e) { return e.textContent; });
  u.update(feedAt(NOW - 2 * 3600000 - 1000)); out.oldAgain = badge().map(function (e) { return e.textContent; });
  u.update(feedAt(NOW - 5 * 3600000)); out.five = badge().map(function (e) { return e.textContent; });
  return out;
}
var ar = run('ar'), en = run('en');
chk(ar.old.b.length === 1 && ar.old.b[0] === 'الحالة متوقفة من 3 ساعة|الحالة متوقفة من 3 ساعة|img' && ar.old.d === 1, 'AR: 3 h old feed shows one dot and "الحالة متوقفة من 3 ساعة" with an aria-label: ' + JSON.stringify(ar.old));
chk(en.old.b.length === 1 && en.old.b[0] === 'Status paused for 3 h|Status paused for 3 h|img' && en.old.d === 1, 'EN: 3 h old feed shows one dot and "Status paused for 3 h" with an aria-label: ' + JSON.stringify(en.old));
chk(ar.oldTxt === 'الحالة متوقفة من 3 ساعة' && en.oldTxt === 'Status paused for 3 h', 'while stale the strip shows the sentence only, no counts from the old feed: ' + ar.oldTxt + ' / ' + en.oldTxt);
chk(/19|1 working|working/.test(en.freshTxt) && /شغّال/.test(ar.freshTxt), 'a fresh feed shows the counts again');
chk(ar.fresh.b === 0 && ar.fresh.d === 0 && en.fresh.b === 0, 'a fresh feed.updated removes the badge and the dot');
chk(ar.edge === 1 && ar.edgeOk === 0, 'the line is "older than 2 h": 2 h and 1 s shows it, exactly 2 h does not');
chk(ar.missing.length === 1 && ar.missing[0] === 'الحالة متوقفة' && en.missing[0] === 'Status paused', 'a missing feed.updated shows the sentence with no number (AR and EN)');
chk(ar.oldAgain.length === 1 && ar.five.length === 1 && ar.five[0] === 'الحالة متوقفة من 5 ساعة', 'the badge is rebuilt, never doubled, and N is whole hours');
chk(/\.nx-stale-dot \{[^}]*background: #fb923c/.test(css) && /\.nx-stale-dot \{[^}]*width: 10px/.test(css), 'the dot is orange (#fb923c) and 10px');
console.log(fails ? 'next-stale-badge FAIL ' + fails + ' of ' + n : 'next-stale-badge PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
