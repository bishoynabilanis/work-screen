/* Tab title and favicon test. Run: node tests/next-tab-status-test.js   (TAB_BAD=1..6 must FAIL)
   Title = fixed phrase with the working count only (AR "مكتب الشغل · N شغّال", EN "Work Office · N working"); stale feed (updated missing or older than 2 h) = title without a number.
   Favicon = SVG circle in the ScreenGlow colours: green when someone works, orange when nobody does, grey when the feed is stale. Written only when the value changes.
   BAD: 1 the stale title keeps the number  2 the dot is green when nobody works  3 the title is rewritten on every update  4 the favicon is rewritten on every update
        5 no English rule in lang.js  6 the stale dot is not grey */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), B = process.env.TAB_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var ui = fs.readFileSync(path.join(root, 'next/ui.js'), 'utf8'), lang = fs.readFileSync(path.join(root, 'next/lang.js'), 'utf8');
if (B === '1') { ui = rep(ui, "var t = n < 0 ? 'مكتب الشغل' :", "var t = n < 0 ? 'مكتب الشغل · ' + 0 + ' شغّال' :"); }
if (B === '2') { ui = rep(ui, "(n > 0 ? (HX ? HX.running : 0x3bd38c) : (HX ? HX.blocked : 0xfb923c))", "(HX ? HX.running : 0x3bd38c)"); }
if (B === '3') { ui = rep(ui, 'if (t !== lastTitle) {', 'if (true) {'); }
if (B === '4') { ui = rep(ui, 'if (col !== lastDot) {', 'if (true) {'); }
if (B === '5') { lang = rep(lang, "return 'Work Office · ' + m[1] + ' working';", 'return m[0];'); }
if (B === '6') { ui = rep(ui, 'n < 0 ? 0x94a3b8 :', 'n < 0 ? 0x3bd38c :'); }
function El(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this._text = ''; this.className = ''; this.hidden = false; }
Object.defineProperty(El.prototype, 'textContent', { get: function () { return this._text + this.children.map(function (c) { return c.textContent; }).join(''); }, set: function (v) { this._text = String(v == null ? '' : v); this.children = []; } });
Object.defineProperty(El.prototype, 'firstChild', { get: function () { return this.children[0] || null; } });
El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; this.sets = (this.sets || 0) + (k === 'href' ? 1 : 0); if (k === 'hidden') { this.hidden = true; } };
El.prototype.getAttribute = function (k) { return k in this.attrs ? this.attrs[k] : null; };
El.prototype.removeAttribute = function (k) { delete this.attrs[k]; if (k === 'hidden') { this.hidden = false; } };
El.prototype.appendChild = function (c) { c.parent = this; this.children.push(c); return c; };
El.prototype.insertBefore = function (c, ref) { var i = this.children.indexOf(ref); this.children.splice(i < 0 ? 0 : i, 0, c); return c; };
El.prototype.addEventListener = function () {};
var core = { exports: {} }; new Function('module', 'self', fs.readFileSync(path.join(root, 'next/ui-core.js'), 'utf8'))(core, undefined);
var glow = { exports: {} }; new Function('module', 'self', fs.readFileSync(path.join(root, 'next/screenglow.js'), 'utf8'))(glow, undefined);
var L = new Function('module', 'window', lang + '; return module.exports;')({ exports: {} }, undefined);
var NOW = Date.parse('2026-12-07T12:00:00Z'), FEED = { assistant: { name: 'ريم', title: 'المديرة' }, departments: [{ id: 'trend', name: 'قسم تريند', floor: 1 }], tasks: [], handoffs: [], staff: [] };
function mk(en) {
  var link = new El('link'), titleSets = 0, title = '', doc = { createElement: function (t) { return new El(t); }, querySelector: function (q) { return /rel="icon"/.test(q) ? link : null; } };
  Object.defineProperty(doc, 'title', { get: function () { return title; }, set: function (v) { title = v; titleSets++; } });
  var world = { document: doc, NextUICore: core.exports, ScreenGlow: glow.exports, NextLang: en ? L : { tr: function (s) { return s; }, learn: function () {} }, addEventListener: function () {}, Office3D: {} };
  new Function('self', 'window', 'document', ui)(world, world, doc);
  var u = world.NextUI.mount(new El('div'), { feed: JSON.parse(JSON.stringify(FEED)), now: NOW });
  function feed(running, agoMs) { var f = JSON.parse(JSON.stringify(FEED)); f.updated = new Date(NOW - agoMs).toISOString(); for (var i = 0; i < 5; i++) { f.staff.push({ id: 's' + i, name: 'x' + i, title: '', dept: 'trend', state: i < running ? 'running' : 'idle', time: f.updated }); } return f; }
  return { u: u, link: link, feed: feed, title: function () { return title; }, titleSets: function () { return titleSets; }, color: function () { var h = link.getAttribute('href') || ''; var m = /fill%3D%22(%23[0-9a-f]{6})/.exec(h); return m ? decodeURIComponent(m[1]) : ''; } };
}
var a = mk(false), e = mk(true);
a.u.update(a.feed(3, 600000)); e.u.update(e.feed(3, 600000));
chk(a.title() === 'مكتب الشغل · 3 شغّال' && e.title() === 'Work Office · 3 working', 'working count in the title, AR and EN: ' + a.title() + ' / ' + e.title());
chk(a.color() === '#3bd38c', 'green dot when someone works: ' + a.color());
a.u.update(a.feed(0, 600000)); chk(a.title() === 'مكتب الشغل · 0 شغّال' && a.color() === '#fb923c', 'nobody working but fresh: count 0 and the orange dot: ' + a.title() + ' ' + a.color());
a.u.update(a.feed(3, 3 * 3600000)); e.u.update(e.feed(3, 3 * 3600000));
chk(a.title() === 'مكتب الشغل' && e.title() === 'Work Office' && !/\d/.test(a.title()) && !/\d/.test(e.title()), 'stale feed (3 h): title without a number: ' + a.title() + ' / ' + e.title());
chk(a.color() === '#94a3b8', 'stale feed: grey dot: ' + a.color());
a.u.update(a.feed(2, 60000)); chk(a.title() === 'مكتب الشغل · 2 شغّال' && a.color() === '#3bd38c', 'fresh again: number and green dot come back');
var t0 = a.titleSets(), h0 = a.link.sets; for (var i = 0; i < 5; i++) { a.u.update(a.feed(2, 60000 + i)); }
chk(a.titleSets() === t0, 'same value on 5 updates: the title is written 0 more times (' + (a.titleSets() - t0) + ')');
chk(a.link.sets === h0, 'same value on 5 updates: the favicon is written 0 more times (' + (a.link.sets - h0) + ')');
chk(/^data:image\/svg\+xml,/.test(a.link.getAttribute('href')) && !/script|http:\/\/(?!www\.w3\.org)/i.test(decodeURIComponent(a.link.getAttribute('href'))), 'the favicon is a plain SVG data URI with a circle only');
console.log(fails ? 'next-tab-status FAIL ' + fails + ' of ' + n : 'next-tab-status PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
