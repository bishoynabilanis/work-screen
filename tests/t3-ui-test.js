/* T3 (UI cleanup) test. Run: node tests/t3-ui-test.js   (T3_BAD=1..5 must FAIL: deliberate-failure check)
   1 the waiting pill is never hidden, 2 the meeting pill comes back, 3 the interim chat leaks a free "say" field,
   4 the Plex @font-face disappears from combined.html, 5 the interim chat shows a state change that only seeded */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.T3_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

/* ---- static: font + hidden pills ---- */
var html = fs.readFileSync(path.join(root, 'next/combined.html'), 'utf8');
var css = fs.readFileSync(path.join(root, 'next/ui.css'), 'utf8');
var uisrc = fs.readFileSync(path.join(root, 'next/ui.js'), 'utf8');
if (bad === '4') { html = html.replace(/@font-face\{font-family:"IBM Plex Sans Arabic"[^}]*}/g, ''); }
if (bad === '2') { uisrc = uisrc.replace("[['org', 'الهيكل'], ['chat', 'شات الفريق'], ['log', 'سجل الشغل']]", "[['org', 'الهيكل'], ['chat', 'شات الفريق'], ['log', 'سجل الشغل'], ['meet', 'ابدأ اجتماع']]"); }
if (bad === '1') { uisrc = uisrc.replace('wait.hidden = n === 0; ', ''); }
if (bad === '3') { uisrc = uisrc.replace('activity.unshift({ id: id, name: st.name, title: st.title, word: word, at:', 'activity.unshift({ id: id, name: st.name, title: st.title, word: st.say || word, at:'); }
if (bad === '5') { uisrc = uisrc.replace('if (was && was !== nowS) {', 'if (true) {'); }

chk(/@font-face\{font-family:"IBM Plex Sans Arabic";src:url\("fonts\/IBMPlexSansArabic-Regular\.woff2"\)/.test(html), 'combined.html loads the Plex regular woff2');
chk(/IBMPlexSansArabic-Bold\.woff2/.test(html), 'combined.html loads the Plex bold woff2');
chk(fs.existsSync(path.join(root, 'next/fonts/IBMPlexSansArabic-Regular.woff2')), 'regular woff2 file exists');
chk(fs.existsSync(path.join(root, 'next/fonts/IBMPlexSansArabic-Bold.woff2')), 'bold woff2 file exists');
chk(fs.existsSync(path.join(root, 'next/fonts/OFL-IBMPlexSansArabic.txt')), 'OFL licence note sits next to the fonts');
chk(/html,body\{[^}]*font-family:"IBM Plex Sans Arabic",system-ui/.test(html), 'the page font stack starts with Plex');
chk(css.indexOf('"IBM Plex Sans Arabic"') >= 0, 'the panels font stack includes Plex');
chk(/\.nx-sheet \{[^}]*backdrop-filter: blur/.test(css), 'the sheet is dark glass (backdrop blur)');

/* ---- minimal DOM stub (only what ui.js uses) ---- */
function El(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this._text = ''; this.className = ''; this.hidden = false; this.listeners = {}; }
El.prototype.remove = function () { if (this.parent) { var i = this.parent.children.indexOf(this); if (i >= 0) { this.parent.children.splice(i, 1); } this.parent = null; } };
Object.defineProperty(El.prototype, 'textContent', {
  get: function () { return this._text + this.children.map(function (c) { return c.textContent; }).join(''); },
  set: function (v) { this._text = String(v == null ? '' : v); this.children = []; }
});
Object.defineProperty(El.prototype, 'firstChild', { get: function () { return this.children[0] || null; } });
El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; if (k === 'hidden') { this.hidden = true; } };
El.prototype.getAttribute = function (k) { return k in this.attrs ? this.attrs[k] : null; };
El.prototype.removeAttribute = function (k) { delete this.attrs[k]; if (k === 'hidden') { this.hidden = false; } };
El.prototype.appendChild = function (c) { if (c.parent) { var i = c.parent.children.indexOf(c); if (i >= 0) { c.parent.children.splice(i, 1); } } c.parent = this; this.children.push(c); return c; };
El.prototype.insertBefore = function (c, ref) { if (c.parent) { var j = c.parent.children.indexOf(c); if (j >= 0) { c.parent.children.splice(j, 1); } } c.parent = this; var i = this.children.indexOf(ref); this.children.splice(i < 0 ? 0 : i, 0, c); return c; };
El.prototype.addEventListener = function (t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); };
El.prototype.click = function () { (this.listeners.click || []).forEach(function (f) { f(); }); };
function flat(e, out) { out = out || []; out.push(e); e.children.forEach(function (c) { flat(c, out); }); return out; }
function findBtns(host) { return flat(host).filter(function (e) { return e.tagName === 'button'; }); }

var core = { exports: {} }; new Function('module', 'self', fs.readFileSync(path.join(root, 'next/ui-core.js'), 'utf8'))(core, undefined);
var host = new El('div'), doc = { createElement: function (t) { return new El(t); } };
var world = { document: doc, NextUICore: core.exports, addEventListener: function () {}, Office3D: {} };
new Function('self', 'window', 'document', uisrc)(world, world, doc);

var FEED0 = { assistant: { name: 'ريم', title: 'المديرة' }, departments: [{ id: 'trend', name: 'قسم تريند', floor: 1 }], tasks: [], handoffs: [],
  staff: [{ id: 'a', name: 'سلمى', title: 'كاتبة', dept: 'trend', state: 'running', time: '2026-12-01T09:00:00Z' }, { id: 'b', name: 'ليلى', title: 'رئيسة', dept: 'trend', level: 'lead', state: 'idle', time: '2026-12-01T09:00:00Z' }] };
var ui = world.NextUI.mount(host, { feed: JSON.parse(JSON.stringify(FEED0)), now: Date.parse('2026-12-01T10:00:00Z') });
var pills = findBtns(host).filter(function (e) { return /nx-pill|nx-wait/.test(e.className); });
chk(pills.filter(function (e) { return e.className.indexOf('nx-pill') === 0; }).length === 3, 'three panel pills: org, chat, log - no meeting pill');
chk(!pills.some(function (e) { return e.textContent.indexOf('ابدأ اجتماع') >= 0; }), 'no "start a meeting" pill anywhere');
var waitBtn = pills.filter(function (e) { return /nx-wait/.test(e.className); })[0];
chk(waitBtn.hidden === true, 'the waiting pill hides while nothing waits for the owner');

/* state change -> interim chat line with fixed words only */
ui.update(JSON.parse(JSON.stringify(FEED0))); /* first refresh: seeds only, like the live overlay right after load */
var f2 = JSON.parse(JSON.stringify(FEED0)); f2.staff[1].state = 'running'; f2.staff[1].time = '2026-12-01T10:05:00Z'; f2.staff[1].say = 'نص حر من البث';
ui.update(f2);
ui.open('chat');
var sheet = flat(host).filter(function (e) { return e.className === 'nx-sheet'; })[0];
chk(sheet.hidden === false && sheet.textContent.indexOf('ليلى') >= 0 && sheet.textContent.indexOf('شغّال') >= 0, 'a real state change appears in Team chat with the fixed state word');
chk(sheet.textContent.indexOf('نص حر') < 0, 'no free text ever appears in the interim chat');
chk(sheet.textContent.indexOf('سلمى') < 0, 'an unchanged person gets no activity line (only real transitions are logged)');
ui.open('log');
chk(sheet.textContent.indexOf('كاتبة') >= 0 && sheet.textContent.indexOf('شغّال') >= 0, 'the interim work log lists running people with fixed state words');

/* owner-waiting task -> waiting pill appears with the count */
var f3 = JSON.parse(JSON.stringify(FEED0));
f3.tasks = [{ id: 't1', title: 'منشور', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-12-01T09:30:00Z' }, { who: 'owner', role: 'manager', state: 'active', at: '' }] }];
ui.update(f3);
chk(waitBtn.hidden === false && waitBtn.textContent === '1 مستنيّنك', 'the waiting pill appears with the count when a task waits for the owner');
ui.open('wait');
chk(sheet.textContent.indexOf('منشور') >= 0, 'the waiting panel lists the real task');

/* real producer content wins over the interim (switch point) */
ui.open('chat');
chk(sheet.textContent.indexOf('تسليمات الشغل بين الناس') >= 0, 'once feed.tasks fills, the chat switches back to real handoffs (switch point works)');

if (fails) { console.log('T3-UI: ' + fails + '/' + n + ' checks FAILED'); process.exit(1); }
console.log('T3-UI: all ' + n + ' checks passed');
