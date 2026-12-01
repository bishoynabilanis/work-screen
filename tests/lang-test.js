/* Run: node tests/lang-test.js   (LBAD=1..5 must FAIL)  1 default not English, 2 phrase left in Arabic, 3 rule drops a number, 4 Arabic mode still translates, 5 NextEn ignores Arabic mode
   The language layer: English by default, natural English for every fixed phrase and rule, nothing translated in Arabic mode, NextEn follows the mode. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.LBAD, fails = 0, AR = /[\u0600-\u06FF]/;
function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/lang.js'), 'utf8');
if (bad === '1') { src = src.replace("return s === 'ar' || s === 'en' ? s : 'en';", "return s === 'ar' || s === 'en' ? s : 'ar';").replace("lang = pick();", "lang = 'ar';"); }
if (bad === '2') { src = src.replace("'جدول النشر'", "'جدول النشر '").replace("'الهيكل': 'Org chart'", "'الهيكل ': 'Org chart'"); }
if (bad === '3') { src = src.replace("return m[1] + ' steps done';", "return 'steps done';"); }
if (bad === '4') { src = src.replace("if (lang !== 'en' || s == null) { return s; }", "if (s == null) { return s; }"); }
var L = new Function('module', 'window', src + '; return module.exports;')({ exports: {} }, undefined);
var NE = fs.readFileSync(path.join(__dirname, '../next/names-en.js'), 'utf8');
if (bad === '5') { NE = NE.replace("function ar() { return !!(root.NextLang && root.NextLang.get() === 'ar'); }", "function ar() { return false; }"); }
var root = { NextLang: L }; var En = new Function('module', 'root', NE.replace(/\}\)\(typeof self[^\n]*$/, '})(root);') + '; return module.exports;')({ exports: {} }, root);
root.NextEn = En; globalThis.NextEn = En;
chk(L.get() === 'en', 'English is the default');
var cases = [['الهيكل', 'Org chart'], ['شات الفريق', 'Team chat'], ['سجل الشغل', 'Work log'], ['ابدأ اجتماع', 'Start a meeting'], ['مفيش مستنّيك', 'Nothing waiting'], ['3 مستنيّنك', '3 waiting for you'],
  ['الدور 4', 'Floor 4'], ['الدور 4 · محتوى', 'Floor 4 · Content'], ['خلّص 5 خطوات', '5 steps done'], ['خلّص خطوتين', '2 steps done'], ['خلّص 1 خطوة', '1 step done'], ['ابدأ الاجتماع (3)', 'Start meeting (3)'],
  ['شغّال 6 · مستني 0 · خلّص 11 · فاضي 32', '6 working · 0 waiting · 11 done · 32 idle'], ['جدول النشر', 'Publishing schedule'], ['في نسخة جديدة - دوس هنا للتحديث', 'New version available - tap here to update'],
  ['  الكاميرا ', '  Camera '], ['مسارات تسليم: 7 · بتخف مع الوقت', 'Handoff trails: 7 · fades over time'], ['Salma', 'Salma'], ['', '']];
cases.forEach(function (c) { chk(L.tr(c[0]) === c[1], 'tr(' + c[0] + ') should be ' + c[1] + ' but is ' + L.tr(c[0])); });
L.learn({ staff: [{ id: 'c1', name: 'سلمى' }], assistant: { name: 'ريم' } });
chk(L.tr('سلمى') === 'Salma' && L.tr('عند سلمى') === 'With Salma' && L.tr('ريم') === 'Reem', 'names come from the feed ids');
chk(En.name('c1', 'سلمى') === 'Salma' && En.floor(4) === 'Floor 4' && En.status('خلّص') === 'Done', 'NextEn English in English mode');
Object.keys(L.EXACT).forEach(function (k) { if (k.trim() && k !== '×') { chk(!AR.test(L.tr(k)), 'every fixed phrase has English: ' + k); } });
L._setLang('ar');
chk(L.tr('الهيكل') === 'الهيكل' && L.tr('خلّص 5 خطوات') === 'خلّص 5 خطوات', 'Arabic mode leaves text alone');
chk(En.name('c1', 'سلمى') === 'سلمى' && En.floor(4) === 'الدور 4' && En.status('خلّص') === 'خلّص' && En.title('جدول النشر') === 'جدول النشر', 'NextEn hands back Arabic in Arabic mode');
console.log(fails ? 'LANG FAIL ' + fails : 'LANG PASS');
process.exit(fails ? 1 : 0);
