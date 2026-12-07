/* node tests/next-sw-test.js: next/sw.js rules, run in a vm with fake caches. SW_BAD=1..6 mutate the source first.
   1 feed cached, 2 models network-first, 3 html cache-first, 4 root sw deletes foreign caches, 5 shell list misses a script, 6 cross-origin handled. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var bad = +process.env.SW_BAD || 0, f = 0;
function chk(c, m) { if (!c) { f++; console.log('FAIL ' + m); } else console.log('PASS ' + m); }
function mut(src, from, to) { if (src.indexOf(from) < 0) { throw new Error('mutation anchor missing: ' + from); } return src.replace(from, to); }
var src = fs.readFileSync(path.join(root, 'next/sw.js'), 'utf8'), rootsw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'next/combined.html'), 'utf8');
if (bad === 1) { src = mut(src, 'NEVER.test(u.pathname)', 'false'); }
if (bad === 2) { src = mut(src, "event.respondWith(cacheFirst(req)); return;", "event.respondWith(networkFirst(req)); return;"); }
if (bad === 3) { src = mut(src, 'event.respondWith(networkFirst(req));\n});', 'event.respondWith(cacheFirst(req));\n});'); }
if (bad === 4) { rootsw = mut(rootsw, " && key.indexOf('office-scene-') === 0", ''); }
if (bad === 5) { src = mut(src, "'./ui.js', ", ''); }
if (bad === 6) { src = mut(src, "u.origin !== self.location.origin || ", ''); }
function world(swSrc, url) {
  var listeners = {}, store = {}, log = [], fetched = [];
  var self_ = { location: new URL(url), addEventListener: function (n, fn) { listeners[n] = fn; }, skipWaiting: function () {}, clients: { claim: function () { return Promise.resolve(); } } };
  var caches = { keys: function () { return Promise.resolve(Object.keys(store)); }, delete: function (k) { delete store[k]; log.push('del ' + k); return Promise.resolve(true); }, open: function (n) { store[n] = store[n] || {}; return Promise.resolve({ put: function (k, v) { store[n][k] = v; return Promise.resolve(); }, add: function () { return Promise.resolve(); } }); }, match: function (k) { for (var n in store) { if (store[n][k]) { return Promise.resolve(store[n][k]); } } return Promise.resolve(undefined); } };
  var ctx = { self: self_, caches: caches, URL: URL, Request: function (u) { return { url: u }; }, Promise: Promise, console: console, fetch: function (r) { fetched.push(r.url); return ctx.online ? Promise.resolve({ ok: true, type: 'basic', clone: function () { return { ok: true, from: 'copy' }; }, from: 'net' }) : Promise.reject(new Error('offline')); }, online: true };
  vm.createContext(ctx); vm.runInContext(swSrc, ctx);
  return { ctx: ctx, listeners: listeners, store: store, log: log, fetched: fetched };
}
function ask(w, url, method) { var out = { handled: false }; w.listeners.fetch({ request: { url: url, method: method || 'GET' }, respondWith: function (p) { out.handled = true; out.p = p; } }); return out; }
var B = 'https://x.github.io/work-screen/next/';
var w = world(src, B + 'sw.js');
chk(!ask(w, 'https://x.github.io/work-screen/feed.json?t=1').handled, 'feed.json is not handled (network only)');
chk(!ask(w, B + 'agents.json?t=1').handled, 'agents.json is not handled');
chk(!ask(w, 'https://other.example/work-screen/next/ui.js').handled, 'cross-origin is not handled');
chk(!ask(w, B + 'ui.js', 'POST').handled, 'non-GET is not handled');
w.store['office-next-v1'] = { 'https://x.github.io/work-screen/next/models/f1.glb': { from: 'cache' } };
var m = ask(w, B + 'models/f1.glb'); w.fetched.length = 0;
chk(m.handled, 'models are handled');
m.p.then(function (r) {
  chk(r.from === 'cache' && w.fetched.length === 0, 'models: cache first, no network when cached');
  var w2 = world(src, B + 'sw.js'); w2.store['office-next-v1'] = { 'https://x.github.io/work-screen/next/combined.html': { from: 'cache' } };
  var h = ask(w2, B + 'combined.html?hour=12');
  return h.p.then(function (r2) {
    chk(r2.from === 'net' && w2.fetched.length === 1, 'html: network first when online');
    w2.ctx.online = false; w2.store['office-next-v1']['https://x.github.io/work-screen/next/combined.html'] = { from: 'cache' };
    return ask(w2, B + 'combined.html?hour=12&x=1').p.then(function (r3) { chk(r3.from === 'cache', 'html: cache when offline, query ignored'); });
  });
}).then(function () {
  var wa = world(src, B + 'sw.js'); wa.store['office-next-v0'] = {}; wa.store['office-scene-v13'] = {}; wa.store['office-next-v1'] = {};
  wa.listeners.activate({ waitUntil: function () {} }); return Promise.resolve().then(function () { return new Promise(function (r) { setTimeout(r, 20); }); }).then(function () { chk(!wa.store['office-next-v0'] && wa.store['office-scene-v13'] && wa.store['office-next-v1'], 'activate deletes only older office-next-* caches'); });
}).then(function () {
  var wr = world(rootsw, 'https://x.github.io/work-screen/sw.js'); wr.store['office-scene-v12'] = {}; wr.store['office-scene-v13'] = {}; wr.store['office-next-v1'] = {};
  wr.listeners.activate({ waitUntil: function () {} });
  return new Promise(function (r) { setTimeout(r, 30); }).then(function () { chk(wr.store['office-next-v1'] && !wr.store['office-scene-v12'] && wr.store['office-scene-v13'], 'root sw activate keeps office-next-*, still prunes its own old caches'); });
}).then(function () {
  var shell = vm.runInContext('SHELL', world(src, B + 'sw.js').ctx).map(function (s) { return s.replace(/^\.\//, ''); });
  var need = []; html.replace(/<script src="([^"]+)"/g, function (a, s) { need.push(s); }); html.replace(/<link rel="stylesheet" href="([^"]+)"/g, function (a, s) { need.push(s); });
  var miss = need.filter(function (s) { return shell.indexOf(s) < 0; });
  chk(miss.length === 0 && need.length > 25, 'every script and stylesheet of combined.html is in the shell list' + (miss.length ? ' (missing ' + miss + ')' : ''));
  var ver = /CACHE_NAME = 'office-next-v1'/.test(src) && !/Date\.now|Math\.random/.test(src);
  chk(ver, 'fixed CACHE_NAME');
  console.log(f ? 'next-sw FAIL ' + f : 'next-sw PASS'); process.exit(f ? 1 : 0);
});
