/* New screen, panel logic with no DOM. Pure functions on feed.json, tested in tests/next-ui-test.js.
   Everything shown comes from fixed Arabic phrases and from feed.json names. No free text from staff is ever displayed. */
(function (root) {
  'use strict';
  var STATE = { running: 'شغّال', done: 'خلّص', waiting: 'مستني', blocked: 'واقف' };
  var STALE_MS = 24 * 3600 * 1000, LIVE_MS = 2 * 3600 * 1000; /* done and blocked stay all day; running and waiting need a sign in the last 2 hours */
  function stateWord(s, nowMs) {
    var t = Date.parse(s && s.time);
    if (!s || !STATE[s.state] || !(t > 0) || nowMs - t > (s.state === 'running' || s.state === 'waiting' ? LIVE_MS : STALE_MS)) { return { key: 'unknown', text: 'فاضي' }; }
    return { key: s.state, text: STATE[s.state] };
  }
  function nameOf(feed, id) {
    if (id === 'reem') { return (feed.assistant && feed.assistant.name) || 'ريم'; }
    if (id === 'owner') { return 'بيشوي'; }
    var s = (feed.staff || []).filter(function (x) { return String(x.id) === String(id); })[0];
    return s ? s.name : '';
  }
  /* The one phrase for a finished step, chosen by its role and by who gets it next. Never anything the sender typed. */
  function phrase(role, toId) {
    if (toId === 'owner') { return 'جاهز لبيشوي، مستني قرارك'; }
    if (toId === 'reem') { return role === 'maker' ? 'خلّصت وسلّمت لريم' : 'راجعت وسلّمت لريم'; }
    if (role === 'maker') { return 'خلّصت وسلّمت للمراجعة'; }
    return 'راجعت وسلّمت للي بعدي';
  }
  /* Team chat: one line per finished step that has a next person. Newest first. */
  /* Same short names the 3D scene shows on its floor picker (floor 9 is the management floor). */
  var DEPT_LABEL = { trend: 'تريند', video: 'فيديو', seo: 'SEO', content: 'محتوى', jessica: 'جيسيكا', mail: 'إيميل', tools: 'أدوات', qa: 'مراجعة', exec: 'الإدارة' };
  function chatLines(feed) {
    var out = [];
    (feed.tasks || []).forEach(function (t) {
      var c = t.chain || [];
      c.forEach(function (e, i) {
        if (e.state !== 'done' || !c[i + 1]) { return; }
        var from = nameOf(feed, e.who), to = nameOf(feed, c[i + 1].who);
        if (!from || !to) { return; }
        out.push({ task: t.id, title: t.title || '', from: e.who, to: c[i + 1].who, fromName: from, toName: to, text: phrase(e.role, c[i + 1].who), at: e.at });
      });
    });
    return out.sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
  }
  /* Tasks whose next step is the owner (Reem delivered, he has not decided). */
  function waitingForOwner(feed) {
    return (feed.tasks || []).filter(function (t) { var c = t.chain || [], l = c[c.length - 1]; return l && l.who === 'owner' && l.state === 'active'; });
  }
  /* Waiting panel rows: who the task came from is the last finished step's person. */
  function waitingItems(feed) {
    return waitingForOwner(feed).map(function (t) {
      var c = t.chain || [], prev = null, i; for (i = c.length - 2; i >= 0; i--) { if (c[i].state === 'done') { prev = c[i]; break; } }
      return { id: t.id, title: t.title || 'شغلة', from: prev ? nameOf(feed, prev.who) : '', reviewer: hasReviewer(t) };
    });
  }
  /* The meeting button says "running" only when the scene hook ran and did not fail. Otherwise it says the request was sent. */
  function meetingWord(result, count) {
    if (result === 'none') { return 'الاجتماع مش متاح لسه'; }
    if (result === true) { return 'الاجتماع شغّال'; }
    if (result === false) { return 'اتبعت للمشهد'; }
    return 'ابدأ الاجتماع (' + count + ')';
  }
  /* Calls a scene hook safely. Hooks passed in by the page win over the scene object. Result: 'none' (no such hook), true (ran, did not return false),
     false (threw, or returned false: for focusPerson that means an unknown id). A hook never breaks the panels. */
  function callHook(hooks, scene, name, args) {
    var f = (hooks && hooks[name]) || (scene && scene[name]);
    if (typeof f !== 'function') { return 'none'; }
    try { return f.apply(scene, args) !== false; } catch (e) { return false; }
  }
  function focusNote(result) { return result === 'none' ? 'المشهد لسه مش متوصّل' : result === false ? 'المشهد مالقاش المكان ده' : ''; }
  function hasReviewer(t) { return (t.chain || []).some(function (e) { return /^review/.test(e.role); }); }
  /* Work log: every task with how far it got, in plain words. */
  function workLog(feed) {
    return (feed.tasks || []).map(function (t) {
      var c = t.chain || [], l = c[c.length - 1], status, who = l ? nameOf(feed, l.who) : '';
      if (!l) { status = 'لسه ما بدأش'; }
      else if (l.who === 'owner' && l.state === 'active') { status = 'مستني قرار بيشوي'; }
      else if (l.state === 'active') { status = 'عند ' + who; }
      else { status = 'خلّص عند ' + who; }
      var dn = c.filter(function (e) { return e.state === 'done'; }).length;
      var mk = c.filter(function (e) { return e.role === 'maker'; })[0]; return { id: t.id, makerId: mk ? mk.who : '', holderId: l && l.state === 'active' ? l.who : (mk ? mk.who : ''), title: t.title || 'شغلة', status: status, steps: c.length, done: dn, doneText: dn ? 'خلّص ' + dn + (dn === 1 ? ' خطوة' : dn === 2 ? ' خطوتين' : dn <= 10 ? ' خطوات' : ' خطوة') : 'لسه ما خلّصش أي خطوة', reviewer: hasReviewer(t) ? '' : 'لسه مفيش مراجع', last: l ? (l.at || '') : '' };
    });
  }
  /* Org chart: owner, Reem, then each department (in floor order) with its people. Leads first. */
  /* What a working or waiting person holds: the title of the open task whose active step is theirs. Nothing is guessed when there is none. */
  function doingOf(feed, id, key) {
    if (key !== 'running' && key !== 'waiting') { return ''; }
    var t = (feed.tasks || []).filter(function (x) { var c = x.chain || [], a = c.filter(function (e) { return e.state === 'active'; })[0]; return a && String(a.who) === String(id); })[0];
    return t ? (t.title || '') : '';
  }
  function orgTree(feed, nowMs) {
    var deps = (feed.departments || []).slice().sort(function (a, b) { return (a.floor || 99) - (b.floor || 99); });
    return {
      owner: { id: 'owner', name: 'بيشوي', role: 'المالك' },
      reem: { id: 'reem', name: (feed.assistant && feed.assistant.name) || 'ريم', role: (feed.assistant && feed.assistant.title) || 'المديرة' },
      departments: deps.map(function (d) {
        var people = (feed.staff || []).filter(function (s) { return s.dept === d.id; }).sort(function (a, b) { return (a.level === 'lead' ? 0 : 1) - (b.level === 'lead' ? 0 : 1); });
        return { id: d.id, name: DEPT_LABEL[d.id] || d.name, floor: d.floor, people: people.map(function (s) { var w = stateWord(s, nowMs); return { id: String(s.id), name: s.name, role: s.title, lead: s.level === 'lead', state: w.key, stateText: w.text, doing: doingOf(feed, s.id, w.key) }; }) };
      })
    };
  }
  /* Status strip: each of the four counts ("21 working") is kept whole and every dot has a no-break space before it, so a line breaks only after a dot,
     never inside a count and never with a dot at the start. The text after the fourth dot (the also-working names) wraps normally. */
  function stripText(s) {
    var p = String(s).split(' \u00b7 ');
    return p.map(function (x, i) { return i < 4 ? x.replace(/ /g, '\u00a0') : x; }).join('\u00a0\u00b7 ');
  }
  var api = { stripText: stripText, stateWord: stateWord, phrase: phrase, chatLines: chatLines, waitingForOwner: waitingForOwner, waitingItems: waitingItems, meetingWord: meetingWord, deptLabels: DEPT_LABEL, callHook: callHook, focusNote: focusNote, workLog: workLog, orgTree: orgTree, hasReviewer: hasReviewer, nameOf: nameOf };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextUICore = api; }
})(typeof self !== 'undefined' ? self : this);
