/* Two languages for the work screen: full English (default) or full Arabic, with a toggle in the top bar.
   NextLang.get() is 'en' or 'ar'. The choice is kept in localStorage ('ws-lang'); ?lang=ar or ?lang=en wins for that load.
   The sources keep their Arabic phrases. In English mode tr() turns each phrase into natural English (not word for word) and a DOM watcher
   applies it to every visible string, including aria-labels, tooltips and the page title. The 3D labels and the TV board use NextEn, which follows get().
   A switch reloads the page, so every canvas is drawn once in the chosen language. Unknown Arabic is left as it is, never blank. No libraries. */
(function (root) {
  'use strict';
  var AR = /[\u0600-\u06FF]/;
  var EXACT = {
    /* top bar and panels */
    'الهيكل': 'Org chart', 'اضغط على أي حد يوصّلك لمكانه': 'Tap anyone to jump to their desk',
    'شات الفريق': 'Team chat', 'تسليمات الشغل بين الناس، بجمل ثابتة': 'Handoffs between people, in short set phrases',
    'سجل الشغل': 'Work log', 'كل شغلة وهي واصلة لفين': 'Where every task stands',
    'ابدأ اجتماع': 'Start a meeting', 'مستنيّنك': 'Waiting for you', 'شغل خلّص مراجعته ومحتاج قرارك': 'Reviewed work that needs your decision',
    'قفل': 'Close', 'الحالة متوقفة': 'Status paused', 'إغلاق': 'Close', 'إخفاء': 'Dismiss', '×': '×',
    'مفيش مستنّيك': 'Nothing waiting', 'لسه مفيش تسليمات': 'No handoffs yet', 'لسه مفيش شغل متسجّل': 'No work logged yet',
    'آخر حركة في الشغل، لحد ما التسليمات تتوصّل': 'Latest activity, until real handoffs arrive', 'لسه مفيش حركة من ساعة ما فتحت الصفحة': 'No activity since you opened the page',
    'مين شغّال على إيه دلوقتي، من حالة الصفحة': 'Who is working on what, from the live status', 'مفيش حد شغّال دلوقتي': 'Nobody working right now',
    'مفيش حاجة مستنياك دلوقتي': 'Nothing is waiting for you right now', 'مستني قرارك': 'Waiting for your decision', 'لسه مفيش مراجع': 'No reviewer yet',
    'شغلة': 'Task', 'الدور': 'Floor', 'الدور 9': 'Floor 9',
    /* states and roles */
    'شغّال': 'Working', 'خلّص': 'Done', 'مستني': 'Waiting', 'واقف': 'Blocked', 'فاضي': 'Idle', 'شغّالة': 'Working', 'شغّال دلوقتي': 'Working now', 'مفيش مستجدّ': 'No update',
    'المالك': 'Owner', 'المديرة': 'Manager', 'صاحب الشغل': 'Owner', 'بيشوي': 'Bishoy', 'ريم': 'Reem',
    'تريند': 'Trend', 'فيديو': 'Video', 'محتوى': 'Content', 'جيسيكا': 'Jessica', 'إيميل': 'Email', 'أدوات': 'Tools', 'مراجعة': 'Review', 'الإدارة': 'Management',
    /* handoff lines (panels, bubbles, tags) */
    'جاهز لبيشوي، مستني قرارك': 'Ready for Bishoy to decide', 'خلّصت وسلّمت لريم': 'Finished and handed over to Reem', 'راجعت وسلّمت لريم': 'Reviewed and passed to Reem',
    'خلّصت وسلّمت للمراجعة': 'Finished and sent for review', 'راجعت وسلّمت للي بعدي': 'Reviewed and passed to the next person',
    'لسه ما بدأش': 'Not started', 'مستني قرار بيشوي': "Waiting for Bishoy's decision", 'لسه ما خلّصش أي خطوة': 'No steps done yet',
    'الشغل خلص، سلّمته للمديرة': 'All done, handed it to the manager', 'خلصت، راجعه لو سمحت': 'Done, please take a look', 'خلصت، خد الشغل': "Done, it's yours now",
    'جاهز للاعتماد': 'Ready for approval', 'للمراجعة النهائية': 'For the final review', 'خلصت، راجع من فضلك': 'Done, please review',
    'اتفضل، المنشور جاهز': 'Here you go, the post is ready', 'تمام، خد المنشور': 'Okay, take the post', 'تمام، هسلمها للمالك': "Okay, I'll hand it to the owner",
    'خلصت المسودة، راجعيها يا محمود': 'Draft is done, Mahmoud, can you review it?', 'راجعتها، بعتها للتدقيق': "Reviewed it, sending it on for checking",
    'باخد مهمة من اللوحة': 'Taking a task from the board', 'شغّال عليها': 'Working on it', 'سلّمتها ورجعت بالنتيجة': 'Handed it over, back with the result',
    'منشور': 'Post', 'منشور فيسبوك': 'Facebook post',
    /* meeting and scene notes */
    'الاجتماع مش متاح لسه': "Meetings aren't available yet", 'الاجتماع شغّال': 'Meeting in progress', 'اتبعت للمشهد': 'Request sent',
    'المشهد لسه مش متوصّل': "The 3D view isn't connected yet", 'المشهد مالقاش المكان ده': "Couldn't find that spot in the 3D view",
    'مش قادر أحمّل حالة الشغل دلوقتي. جرّب تفتح الصفحة تاني.': "Can't load the work status right now. Try reopening the page.",
    'الرسم وقف مؤقتًا ورجوعه شغّال تلقائي': 'The 3D view paused and will resume on its own', 'الرسم وقف وماقدرش يرجع. حدّث الصفحة': "The 3D view stopped and couldn't recover. Refresh the page",
    /* camera menu and dialogs */
    'الكاميرا': 'Camera', 'المبنى': 'Building', 'الشاشة': 'Screen', 'من فوق': 'Top view', 'السلّم': 'Stairs', 'الصالة': 'Lounge', 'من المدخل': 'Entrance',
    'من ناحية الشاشة': 'Screen side', 'من الركن': 'Corner', 'مكتب المالك': "Owner's office", 'باب مكتب المالك': "Owner's office door", 'قرّب على مكتب': 'Desk close-up', 'الأسانسير': 'Elevator',
    'تابع اللي شغّال': 'Follow active', 'متابعة الفريق كله': 'Follow team', 'جولة الشغالين': 'Worker tour',
    'ملء الشاشة': 'Fullscreen', 'خروج من ملء الشاشة': 'Exit fullscreen', 'كلامي': 'Say something',
    'اكتب كلامك. بيظهر فوق شخصيتك في مكتبك. بيتحفظ على جهازك بس، ومبيتبعتش لأي مكان.': 'Type your message. It shows above your character at your desk. It is saved on this device only and never sent anywhere.',
    'حفظ': 'Save', 'مسح': 'Clear', 'مكتب الشغل (النسخة الجديدة)': 'Work Office (new version)', 'مكتب الشغل': 'Work Office',
    /* keep awake, trails, updates */
    'عرض مستمر': 'Keep screen on', 'إيقاف العرض المستمر': 'Stop keeping screen on', 'العرض المستمر شغّال': 'Screen will stay on', 'العرض المستمر مقفول': 'Keep-awake is off',
    'العرض المستمر واقف مؤقتًا (بطارية ضعيفة أو توفير طاقة)': 'Paused for now (low battery or power saver)', 'العرض المستمر واقف مؤقتًا لحد ما ترجع للصفحة': 'Paused until you come back to this page',
    'المتصفح ده مش بيسمح بإبقاء الشاشة منوّرة': "This browser can't keep the screen on", 'المتصفح رفض إبقاء الشاشة منوّرة، جرّب تضغط تاني': 'The browser refused to keep the screen on. Try tapping again',
    'آثار التسليم': 'Handoff trails', 'آثار التسليم مخفية': 'Handoff trails hidden', 'آثار التسليم مقفولة في العرض التجريبي': 'Handoff trails are off in demo mode',
    'لسه مفيش تسليمات محفوظة على الجهاز ده': 'No handoffs saved on this device yet', 'بتخف مع الوقت': 'fades over time',
    'مسارات محلية لآخر ٤٨ ساعة، أقوى ٢٤ مسار ظاهرين. وزن الحركة بيقل للنص كل ٦ ساعات. مش سجل شامل للشغل.': 'Local trails from the last 48 hours, with the 24 strongest shown. Activity weight halves every 6 hours. This is not a full work history.',
    'في نسخة جديدة - دوس هنا للتحديث': 'New version available - tap here to update'
  };
  var SHORTS = { 'تريند': 'Trend', 'فيديو': 'Video', 'SEO': 'SEO', 'محتوى': 'Content', 'جيسيكا': 'Jessica', 'إيميل': 'Email', 'أدوات': 'Tools', 'مراجعة': 'Review', 'الإدارة': 'Management' };
  /* "Also working" strip names for real agents. Order: 1) the desk table (names-en.js, learned from the feed, so strip and desk can never drift), 2) LATFIX, only for names that are not in that table, 3) a plain letter map as the last resort. */
  var LAT = { 'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ء': '', 'ؤ': 'o', 'ئ': 'e', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'o', 'ي': 'i', 'ى': 'a' };
  var LATFIX = { 'إبراهيم': 'Ibrahim', 'ابراهيم': 'Ibrahim', 'ياسر': 'Yasser', 'ريم': 'Reem', 'سيف': 'Seif', 'محمد': 'Mohamed', 'احمد': 'Ahmed', 'أحمد': 'Ahmed', 'عمر': 'Omar', 'علي': 'Ali', 'خالد': 'Khaled', 'تامر': 'Tamer', 'مريم': 'Maryam' };
  function translit(w) {
    var s = String(w || '').replace(/[\u064B-\u0652\u0640]/g, '').trim(); if (!AR.test(s)) { return s; }
    return s.split(/\s+/).map(function (p) {
      if (LATFIX[p]) { return LATFIX[p]; }
      var o = ''; for (var i = 0; i < p.length; i++) { var c = p.charAt(i); o += Object.prototype.hasOwnProperty.call(LAT, c) ? LAT[c] : (AR.test(c) ? '' : c); }
      return o.charAt(0).toUpperCase() + o.slice(1);
    }).join(' ');
  }
  var names = {}, lang = 'en';
  function stored() { try { return root.localStorage.getItem('ws-lang'); } catch (e) { return null; } }
  function pick() {
    var m = root.location && /[?&]lang=(ar|en)\b/.exec(root.location.search || '');
    if (m) { return m[1]; }
    var s = stored(); return s === 'ar' || s === 'en' ? s : 'en';
  }
  lang = pick();
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  /* Each rule: [pattern, function(match, tr)] */
  var RULES = [
    [/^الدور (\d+)$/, function (m) { return 'Floor ' + m[1]; }],
    [/^الدور (\d+) · (.*)$/, function (m, t) { return 'Floor ' + m[1] + ' · ' + t(m[2]); }],
    [/^شغّال (\d+) · مستني (\d+) · خلّص (\d+) · فاضي (\d+)(?: · كمان شغّالين: (.*))?$/, function (m, t) {
      var s = m[1] + ' working · ' + m[2] + ' waiting · ' + m[3] + ' done · ' + m[4] + ' idle';
      return m[5] ? s + ' · Also working: ' + m[5].split('، ').map(function (x) { var r = t(x); return AR.test(r) ? translit(r) : r; }).join(', ') : s;
    }],
    [/^الحالة متوقفة من (\d+) ساعة$/, function (m) { return 'Status paused for ' + m[1] + ' h'; }],
    [/^مكتب الشغل · (\d+) شغّال$/, function (m) { return 'Work Office · ' + m[1] + ' working'; }],
    [/^(\d+) مستنيّنك$/, function (m) { return m[1] + ' waiting for you'; }],
    [/^شغّال على: (.*)$/, function (m, t) { return 'Working on: ' + t(m[1]); }],
    [/^عند (.*)$/, function (m, t) { return 'With ' + t(m[1]); }],
    [/^خلّص عند (.*)$/, function (m, t) { return 'Finished, last step with ' + t(m[1]); }],
    [/^جاي من (.*)$/, function (m, t) { return 'From ' + t(m[1]); }],
    [/^خلّص (\d+) خطوة$/, function (m) { return plural(+m[1], 'step done', 'steps done'); }],
    [/^خلّص (\d+) خطوات$/, function (m) { return m[1] + ' steps done'; }],
    [/^خلّص خطوتين$/, function () { return '2 steps done'; }],
    [/^اختار لحد (\d+) ناس، والباقي على الشاشة$/, function (m) { return 'Pick up to ' + m[1] + ' people. The rest stay on the screen'; }],
    [/^ابدأ الاجتماع \((\d+)\)$/, function (m) { return 'Start meeting (' + m[1] + ')'; }],
    [/^مسارات تسليم: (.*)$/, function (m, t) { return 'Handoff trails: ' + t(m[1]); }],
    [/^(.*) سلّم إلى (.*)$/, function (m, t) { return t(m[1]) + ' handed off to ' + t(m[2]); }],
    [/^سلّم إلى (.*)$/, function (m, t) { return 'Handed off to ' + t(m[1]); }],
    [/^✓ (.*)$/, function (m, t) { return '✓ ' + t(m[1]); }],
    [/^(.*) ← (.*)$/, function (m, t) { return t(m[1]) + ' ← ' + t(m[2]); }]
  ];
  function tr(s) {
    if (lang !== 'en' || s == null) { return s; }
    s = String(s);
    if (!AR.test(s)) { return s; }
    var lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s)[0], core = s.slice(lead.length, s.length - trail.length);
    if (!core) { return s; }
    return lead + one(core) + trail;
  }
  function one(c) {
    if (EXACT.hasOwnProperty(c)) { return EXACT[c]; }
    if (names.hasOwnProperty(c)) { return names[c]; }
    var En = root.NextEn, i, m;
    for (i = 0; i < RULES.length; i++) { m = RULES[i][0].exec(c); if (m) { return RULES[i][1](m, one); } }
    if (En) {
      if (En.TITLES && En.TITLES.hasOwnProperty(c)) { return En.TITLES[c]; }
      var d = En.deptByName ? En.deptByName(c) : c; if (d && d !== c && !AR.test(d)) { return d; }
    }
    if (SHORTS.hasOwnProperty(c)) { return SHORTS[c]; }
    if (c.indexOf(' · ') > 0) { return c.split(' · ').map(one).join(' · '); }
    if (c.indexOf('، ') > 0) { return c.split('، ').map(one).join(', '); }
    return c;
  }
  function learn(feed) {
    var En = root.NextEn; if (!feed || !En || !En.NAMES) { return; }
    (feed.staff || []).forEach(function (s) { if (s && s.name && En.NAMES[s.id]) { names[s.name] = En.NAMES[s.id]; var b = String(s.name).replace(/\s*\(.*$/, '').trim(); if (b && !names[b]) { names[b] = En.NAMES[s.id].replace(/\s*\(.*$/, ''); } } });
    if (feed.assistant && feed.assistant.name) { names[feed.assistant.name] = En.NAMES.reem || 'Reem'; }
  }
  function set(l) {
    if (l !== 'ar' && l !== 'en') { return; }
    try { root.localStorage.setItem('ws-lang', l); } catch (e) { /* private mode: the URL parameter still carries it */ }
    var loc = root.location, q = loc.search || '';
    if (/[?&]lang=/.test(q)) { loc.search = q.replace(/([?&])lang=(ar|en)/, '$1lang=' + l); } else { loc.reload(); }
  }
  var api = { translit: translit, get: function () { return lang; }, set: set, tr: tr, learn: learn, EXACT: EXACT, _setLang: function (l) { lang = l; }, _names: names };
  /* DOM part: browser only */
  function watch(doc) {
    var orig = typeof WeakMap === 'function' ? new WeakMap() : null, ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
    function skip(n, attr) { for (; n; n = n.parentNode) { if (n.nodeType === 1 && (n.hasAttribute('data-nolang') || (!attr && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.nodeName)))) { return true; } } return false; }
    function text(n) { var v = n.nodeValue; if (!v || !AR.test(v) || skip(n)) { return; } var t = tr(v); if (t !== v) { n.nodeValue = t; } }
    function attrs(e) { if (e.nodeType !== 1 || skip(e, true)) { return; } ATTRS.forEach(function (a) { var v = e.getAttribute(a); if (v && AR.test(v)) { var t = tr(v); if (t !== v) { e.setAttribute(a, t); } } }); }
    function walk(n) {
      if (n.nodeType === 3) { text(n); return; }
      if (n.nodeType !== 1) { return; }
      attrs(n); for (var c = n.firstChild; c; c = c.nextSibling) { walk(c); }
    }
    if (doc.title && AR.test(doc.title)) { doc.title = tr(doc.title); }
    doc.documentElement.lang = 'en'; doc.documentElement.dir = 'ltr'; doc.documentElement.classList.add('lang-en');
    walk(doc.documentElement);
    new root.MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') { text(m.target); }
        else if (m.type === 'attributes') { attrs(m.target); }
        else { [].forEach.call(m.addedNodes, walk); }
      });
      if (doc.title && AR.test(doc.title)) { doc.title = tr(doc.title); }
    }).observe(doc.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    void orig;
  }
  function toggle(doc) {
    var b = doc.getElementById('lgT'); if (!b) { return; }
    b.textContent = lang === 'en' ? 'عربي' : 'English'; b.setAttribute('lang', lang === 'en' ? 'ar' : 'en');
    b.setAttribute('aria-label', lang === 'en' ? 'التبديل إلى العربية (Switch to Arabic)' : 'Switch to English (التبديل إلى الإنجليزية)');
    b.onclick = function () { set(lang === 'en' ? 'ar' : 'en'); };
  }
  root.NextLang = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (root.document && root.MutationObserver) {
    if (lang === 'ar') { root.document.documentElement.classList.add('lang-ar'); }
    var go = function () { if (lang === 'en') { watch(root.document); } toggle(root.document); };
    if (root.document.readyState === 'loading') { root.document.addEventListener('DOMContentLoaded', go); } else { go(); }
  }
})(typeof window !== 'undefined' ? window : this);
