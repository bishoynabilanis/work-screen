/* Run: node tests/lang-test.js   (LBAD=1..6 must FAIL)  1 default not English, 2 phrase left in Arabic, 3 rule drops a number, 4 Arabic mode still translates, 5 NextEn ignores Arabic mode
   The language layer: English by default, natural English for every fixed phrase and rule, nothing translated in Arabic mode, NextEn follows the mode. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.LBAD, fails = 0, AR = /[\u0600-\u06FF]/;
function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/lang.js'), 'utf8');
if (bad === '1') { src = src.replace("return s === 'ar' || s === 'en' ? s : 'en';", "return s === 'ar' || s === 'en' ? s : 'ar';").replace("lang = pick();", "lang = 'ar';"); }
if (bad === '2') { src = src.replace("'جدول النشر'", "'جدول النشر '").replace("'الهيكل': 'Org chart'", "'الهيكل ': 'Org chart'"); }
if (bad === '3') { src = src.replace("return m[1] + ' steps done';", "return 'steps done';"); }
if (bad === '6') { src = src.replace('return AR.test(r) ? translit(r) : r;', 'return r;'); }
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
var also = L.tr('شغّال 2 · مستني 0 · خلّص 1 · فاضي 5 · كمان شغّالين: إبراهيم، مريم، سلمى');
chk(!AR.test(also) && /Also working: Ibrahim, [A-Z][a-z]+, Salma$/.test(also), 'the also-working strip has no Arabic in English mode: ' + also);
chk(!AR.test(L.tr('شغّال 1 · مستني 0 · خلّص 0 · فاضي 1 · كمان شغّالين: شهاب الدين')), 'an unknown name is spelled out in Latin letters');
L._setLang('ar');
chk(L.tr('شغّال 2 · مستني 0 · خلّص 1 · فاضي 5 · كمان شغّالين: إبراهيم') === 'شغّال 2 · مستني 0 · خلّص 1 · فاضي 5 · كمان شغّالين: إبراهيم', 'Arabic mode keeps the Arabic name in the strip');
chk(L.tr('الهيكل') === 'الهيكل' && L.tr('خلّص 5 خطوات') === 'خلّص 5 خطوات', 'Arabic mode leaves text alone');
chk(En.name('c1', 'سلمى') === 'سلمى' && En.floor(4) === 'الدور 4' && En.status('خلّص') === 'خلّص' && En.title('جدول النشر') === 'جدول النشر', 'NextEn hands back Arabic in Arabic mode');
L._setLang('en');
var FEED = JSON.parse(fs.readFileSync(path.join(__dirname, '../feed.json'), 'utf8')); L.learn(FEED);
var AGENTS = ['سلوى', 'إبراهيم', 'ريان', 'آية', 'كامل', 'ياسر', 'رشا', 'شريف', 'شهد', 'ريم', 'عادل', 'سمر', 'محمود', 'طارق', 'سيف', 'ياسمين', 'ماجد', 'نهى', 'باسل', 'وليد'];
var OVER = { 'إبراهيم': 'Ibrahim', 'ياسر': 'Yasser', 'ريم': 'Reem', 'سيف': 'Seif' }, TABLE = {};
Object.keys(En.NAMES).forEach(function (id) { TABLE[En.NAMES[id].replace(/\s*\(.*$/, '')] = id; });
var desk = {}; FEED.staff.forEach(function (s) { desk[String(s.name).replace(/\s*\(.*$/, '').trim()] = En.NAMES[s.id].replace(/\s*\(.*$/, ''); });
AGENTS.forEach(function (n) {
  var g = L.tr('شغّال 1 · مستني 0 · خلّص 0 · فاضي 1 · كمان شغّالين: ' + n).split('Also working: ')[1];
  var want = desk[n] || OVER[n];
  chk(want && g === want && /^[A-Z][a-z]+$/.test(g) && /[aeiouy]/i.test(g), 'agent name ' + n + ' comes from the desk table or the small override list: ' + g + ' (want ' + want + ')');
  if (desk[n]) { chk(g === desk[n] && !!TABLE[g], 'same spelling as the desk (' + n + ' -> ' + g + ')'); }
});
chk(L.tr('شغّال 1 · مستني 0 · خلّص 0 · فاضي 1 · كمان شغّالين: شريف') === '1 working · 0 waiting · 0 done · 1 idle · Also working: Sherif', 'Sharif/Sherif: the strip uses the desk spelling Sherif');
var also2 = L.tr('شغّال 1 · مستني 0 · خلّص 0 · فاضي 1 · كمان شغّالين: ' + AGENTS.join('، '));
chk(!AR.test(also2) && also2.split('Also working: ')[1].split(', ').length === AGENTS.length, 'the strip with all 20 names has no Arabic: ' + also2);
[['محمد', 'Mohamed'], ['أحمد', 'Ahmed'], ['عمر', 'Omar'], ['علي', 'Ali'], ['خالد', 'Khaled'], ['تامر', 'Tamer']].forEach(function (c) { chk(L.translit(c[0]) === c[1], 'common fallback name ' + c[0] + ' -> ' + c[1]); });
chk(L.translit('Bob') === 'Bob' && !AR.test(L.translit('شهاب الدين')), 'translit basics (unknown names still get Latin letters)');
console.log(fails ? 'LANG FAIL ' + fails : 'LANG PASS');
process.exit(fails ? 1 : 0);
