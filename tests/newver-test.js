/* Run: node tests/newver-test.js   (NBAD=1..5 must FAIL)  1 reloads by itself, 2 banner when nothing changed, 3 checks while the tab is hidden, 4 dismiss does not hide, 5 tap does not reload
   The banner appears only when the page or a script changed, and only a tap reloads. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.NBAD, fails = 0;
function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/newver.js'), 'utf8');
if (bad === '1') { src = src.replace("if (s !== base) { show(s); }", "if (s !== base) { show(s); o.win.location.reload(); }"); }
if (bad === '2') { src = src.replace("if (s !== base) { show(s); }", "show(s);"); }
if (bad === '3') { src = src.replace("if (o.doc.hidden || busy)", "if (busy)"); }
if (bad === '4') { src = src.replace("bar.hidden = true;", ""); }
if (bad === '6') { src = src.replace("bar.style.top = Math.round((b > 0 && b < 400 ? b : 56) + 8) + 'px';", ''); }
if (bad === '5') { src = src.replace("go.onclick = function () { o.win.location.reload(); };", ""); }
var NV = new Function('module', 'window', src + '; return module.exports;')({ exports: {} }, undefined);
function el() { var e = { children: [], style: {}, hidden: false, attrs: {}, setAttribute: function (k, v) { e.attrs[k] = v; }, appendChild: function (c) { e.children.push(c); } }; return e; }
var body = el(), hiddenTab = false, reloads = 0, texts = { '/p.html': 'a', '/s.js': 'b' }, fetched = 0;
var doc = { body: body, createElement: el, querySelector: function () { return { getBoundingClientRect: function () { return { bottom: 120 }; } }; } }; Object.defineProperty(doc, 'hidden', { get: function () { return hiddenTab; } });
function f(u) { fetched++; var p = u.split('?')[0]; return Promise.resolve({ ok: true, text: function () { return Promise.resolve(texts[p]); } }); }
var v = NV.create({ fetch: f, doc: doc, win: { location: { reload: function () { reloads++; } } }, urls: ['/p.html', '/s.js'] });
function bar() { return body.children[0]; }
v.check().then(function () { return v.check(); }).then(function () {
  chk(!bar(), 'no banner when nothing changed'); texts['/s.js'] = 'c'; hiddenTab = true; var n = fetched; return v.check().then(function () { chk(fetched === n && !bar(), 'no check while hidden'); hiddenTab = false; return v.check(); });
}).then(function () {
  chk(bar() && !bar().hidden, 'banner shows after a script changed'); chk(reloads === 0, 'no reload by itself'); chk(bar().style.top === '128px', 'placed 8px under the nav'); chk(/nowrap/.test(bar().style.cssText), 'no wrapping');
  var go = bar().children[0], x = bar().children[1]; chk(/في نسخة جديدة - دوس هنا للتحديث/.test(go.textContent), 'banner words');
  go.onclick(); chk(reloads === 1, 'tap reloads'); x.onclick(); chk(bar().hidden === true, 'dismiss hides');
  return v.check();
}).then(function () { chk(bar().hidden === true, 'stays dismissed for the same version'); texts['/p.html'] = 'z'; return v.check(); }).then(function () {
  chk(bar().hidden === false, 'a newer version shows it again'); console.log(fails ? 'NEWVER FAIL ' + fails : 'NEWVER PASS'); process.exit(fails ? 1 : 0);
});
