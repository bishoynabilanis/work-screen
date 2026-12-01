/* Run: node tests/names-en-test.js   (NBAD=1..3 must FAIL)  1 a name is Arabic, 2 board still draws Arabic, 3 combined.html does not load names-en.js */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.NBAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var r = path.join(__dirname, '..'), src = fs.readFileSync(path.join(r, 'next/names-en.js'), 'utf8'), o = fs.readFileSync(path.join(r, 'next/office-next.js'), 'utf8'), h = fs.readFileSync(path.join(r, 'next/combined.html'), 'utf8');
if (bad === '1') { src = src.replace("c1: 'Salma'", "c1: 'سلمى'"); }
if (bad === '2') { o = o.replace("x.fillText(enN, rx", "x.fillText(s.name || '', rx"); }
if (bad === '4') { h = h.replace('.pill i:not(:empty):before{content:"\\00b7  "}', ''); }
if (bad === '3') { h = h.replace('<script src="names-en.js"></script>', ''); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var E = m.exports;
var feed = JSON.parse(fs.readFileSync(path.join(r, 'feed.json'), 'utf8')), arab = /[\u0600-\u06FF]/;
var missName = feed.staff.filter(function (s) { return arab.test(E.name(s.id, s.name)); }).map(function (s) { return s.id; });
var missTitle = feed.staff.filter(function (s) { return arab.test(E.title(s.title)); }).map(function (s) { return s.id + ':' + s.title; });
var missDept = feed.departments.filter(function (d) { return arab.test(E.deptByName(d.name)); }).map(function (d) { return d.id; });
chk(!missName.length, 'every staff name has an English label (' + missName.join() + ')');
chk(!missTitle.length, 'every job title has an English label (' + missTitle.join() + ')');
chk(!missDept.length, 'every department name has an English label (' + missDept.join() + ')');
chk(!arab.test(E.name('reem', 'ريم')) && !arab.test(E.title('المديرة')), 'the manager is English too');
chk(E.name('zz9', 'اسم') === 'اسم' && E.title('جديد') === 'جديد', 'unknown people fall back to the original, never blank');
chk(['شغّال دلوقتي', 'خلّص', 'مستني', 'واقف', 'مفيش مستجدّ'].every(function (a) { return !arab.test(E.status(a)); }), 'all board statuses are English');
chk(/EN\.floor\(n\)/.test(o) && /x\.fillText\(enN, rx/.test(o) && /x\.fillText\(enT,/.test(o) && /EN\.deptByName/.test(o), 'the TV board and floor sign draw the English text');
chk(/nb\.textContent = EN\.name\(s\.id, s\.name\)/.test(o), 'the name tags over people are English');
chk(/<script src="names-en\.js"><\/script><script src="office-next\.js">/.test(h), 'combined.html loads names-en.js before office-next.js');
chk(/\.pill i\{[^}]*margin:0 6px\}\.pill i:not\(:empty\):before\{content:"\\00b7/.test(h), 'name and title are separated: a dot and 6px each side (not jammed together)');
console.log(fails ? 'names-en-test FAIL ' + fails + ' of ' + n : 'names-en-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
