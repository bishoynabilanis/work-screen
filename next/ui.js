/* New screen, dark panels. Needs ui-core.js first. Mount: NextUI.mount(document.getElementById('nx-ui'), { feed: feedObject, hooks: { focus(id), meeting(ids), setFloor(n) } }).
   Hooks default to window.Office3D when it exists. Text is built with textContent only. Panels: org chart, team chat, work log, start a meeting, waiting for you. */
(function (root) {
  'use strict';
  var C = root.NextUICore, MAX_MEET = 6;
  function h(tag, cls, text, attrs) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text != null) { e.textContent = text; } if (attrs) { Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); } return e; }
  function kids(p, a) { a.forEach(function (c) { if (c) { p.appendChild(c); } }); return p; }
  function mount(host, opts) {
    function learn(f) { if (root.NextLang) { root.NextLang.learn(f); } } learn(opts.feed);
    var feed = opts.feed, hooks = opts.hooks || {}, now = opts.now || Date.now(), open = '', picked = [], meetingOn = false, meetingSent = false, selected = '', note = '';
    function O3() { return root.Office3D || {}; }  /* looked up at call time: the scene may load after the panels */
    function call(n, a) { return C.callHook(hooks, O3(), n, a) === true; }
    function focus(id) { var r = C.callHook(hooks, O3(), 'focusPerson', [id]); note = C.focusNote(r); return r; }
    function tap(el, id) { if (!id) { return el; } var b = h('button', 'nx-rowbtn', null, { type: 'button' }); while (el.firstChild) { b.appendChild(el.firstChild); } b.addEventListener('click', function () { focus(id); render(); }); el.className += ' nx-hasbtn'; el.appendChild(b); return el; }
    function hasHook(n) { return typeof (hooks[n] || O3()[n]) === 'function'; }
    var bar = h('div', 'nx-bar'), sheet = h('section', 'nx-sheet', null, { hidden: '', 'aria-live': 'polite' });
    /* Meetings are on the backlog: the pill stays hidden until a real Office3D.meeting hook exists (a dead button is worse than no button). */
    var PANELS = [['org', 'الهيكل'], ['chat', 'شات الفريق'], ['log', 'سجل الشغل']], btns = {};
    PANELS.forEach(function (p) { var b = h('button', 'nx-pill', p[1], { type: 'button', 'data-panel': p[0], 'aria-pressed': 'false' }); b.addEventListener('click', function () { toggle(p[0]); }); btns[p[0]] = b; bar.appendChild(b); });
    var wait = h('button', 'nx-wait', '', { type: 'button', 'data-panel': 'wait' }); wait.addEventListener('click', function () { toggle('wait'); }); bar.appendChild(wait);
    var strip = h('div', 'nx-also', '', { 'aria-live': 'polite' });
    /* INTERIM-T3 BEGIN. Until a producer fills feed.tasks/handoffs, Team chat shows real staff state changes the page itself saw
       (fixed phrases, job titles only, nothing free), and Work log shows current per-person state from feed.staff.
       Switch point: the moment feed.tasks/handoffs carry data, C.chatLines/C.workLog return non-empty and the interim path is skipped. */
    var activity = [], prevStates = {};
    function trackActivity(f) {
      (f.staff || []).forEach(function (st) {
        var id = String(st.id), was = prevStates[id], nowS = st.state || 'unknown';
        if (was && was !== nowS) {
          var word = { running: 'شغّال', done: 'خلّص', blocked: 'واقف', waiting: 'مستني', idle: 'فاضي', unknown: 'مفيش مستجدّ' }[nowS];
          if (word) { activity.unshift({ id: id, name: st.name, title: st.title, word: word, at: st.time || '' }); }
        }
        prevStates[id] = nowS;
      });
      if (activity.length > 30) { activity = activity.slice(0, 30); }
    }
    trackActivity(feed);
    var firstUpdate = true; /* the first refresh carries the initial live overlay (states as they are, not new starts) - seed it, do not log it */
    /* INTERIM-T3 END */
    host.textContent = ''; kids(host, [bar, strip, sheet]);
    function toggle(k) { open = open === k ? '' : k; note = ''; render(); }
    function head(title, sub) { var x = h('button', 'nx-x', '×', { type: 'button', 'aria-label': 'قفل' }); x.addEventListener('click', function () { open = ''; render(); }); return kids(h('div', 'nx-head'), [kids(h('div'), [h('h2', '', title), sub ? h('p', 'nx-sub', sub) : null]), x]); }
    function person(p, extra) {
      var b = h('button', 'nx-card' + (p.id === selected ? ' sel' : ''), null, { type: 'button', 'data-id': p.id });
      kids(b, [h('strong', '', p.name), h('span', 'nx-role', p.role || ''), p.state ? kids(h('span', 'nx-st ' + p.state), [h('i', 'dot', '', { 'aria-hidden': 'true' }), h('span', '', p.stateText)]) : null, p.doing ? h('span', 'nx-doing', 'شغّال على: ' + p.doing) : null]);
      if (extra) { b.addEventListener('click', extra); }
      return b;
    }
    function org() {
      var t = C.orgTree(feed, now), box = h('div', 'nx-body');
      kids(box, [head('الهيكل', 'اضغط على أي حد يوصّلك لمكانه')]);
      kids(box, [kids(h('h3', 'nx-mgmt'), [h('span', '', C.deptLabels.exec), h('em', '', 'الدور 9')]), kids(h('div', 'nx-top'), [person({ id: 'owner', name: t.owner.name, role: t.owner.role }, function () { selected = 'owner'; focus('owner'); render(); }), person({ id: 'reem', name: t.reem.name, role: t.reem.role }, function () { selected = 'reem'; focus('reem'); render(); })])]);
      t.departments.forEach(function (d) {
        var g = h('div', 'nx-dept'); kids(g, [kids(h('h3'), [h('span', '', d.name), h('em', '', 'الدور ' + d.floor)])]);
        var row = h('div', 'nx-row'); d.people.forEach(function (p) { row.appendChild(person(p, function () { selected = p.id; focus(p.id); render(); })); }); g.appendChild(row); box.appendChild(g);
      });
      return box;
    }
    function chat() {
      var box = h('div', 'nx-body'), ls = C.chatLines(feed);
      if (!ls.length) { /* INTERIM-T3: no producer handoffs yet - show observed state changes instead */
        kids(box, [head('شات الفريق', 'آخر حركة في الشغل، لحد ما التسليمات تتوصّل')]);
        if (!activity.length) { box.appendChild(h('p', 'nx-empty', 'لسه مفيش حركة من ساعة ما فتحت الصفحة')); }
        var ua = h('ul', 'nx-list');
        activity.forEach(function (a2) { ua.appendChild(tap(kids(h('li', 'nx-msg'), [kids(h('span', 'nx-who'), [h('strong', '', a2.name)]), h('span', 'nx-line', a2.word), a2.title ? h('span', 'nx-tag', a2.title) : null]), a2.id)); });
        box.appendChild(ua); return box;
      }
      kids(box, [head('شات الفريق', 'تسليمات الشغل بين الناس، بجمل ثابتة')]);
      if (!ls.length) { box.appendChild(h('p', 'nx-empty', 'لسه مفيش تسليمات')); }
      var ul = h('ul', 'nx-list'); ls.slice(0, 30).forEach(function (l) { ul.appendChild(tap(kids(h('li', 'nx-msg'), [kids(h('span', 'nx-who'), [h('strong', '', l.fromName), h('span', 'nx-arrow', ' ← ', { 'aria-hidden': 'true' }), h('span', '', l.toName)]), h('span', 'nx-line', l.text), l.title ? h('span', 'nx-tag', l.title) : null]), l.from)); }); box.appendChild(ul); return box;
    }
    function log() {
      var box = h('div', 'nx-body'), ls = C.workLog(feed);
      if (!ls.length) { /* INTERIM-T3: no producer tasks yet - show per-person state from feed.staff */
        kids(box, [head('سجل الشغل', 'مين شغّال على إيه دلوقتي، من حالة الصفحة')]);
        var words = { running: 'شغّال', waiting: 'مستني', done: 'خلّص', blocked: 'واقف', idle: 'فاضي', unknown: 'مفيش مستجدّ' };
        var rows = (feed.staff || []).filter(function (st) { return st.state === 'running' || st.state === 'blocked' || st.state === 'waiting'; });
        if (!rows.length) { box.appendChild(h('p', 'nx-empty', 'مفيش حد شغّال دلوقتي')); }
        var ul2 = h('ul', 'nx-list');
        rows.forEach(function (st) { ul2.appendChild(tap(kids(h('li', 'nx-job'), [h('strong', '', st.title || st.name), h('span', 'nx-line', st.name), h('span', 'nx-line', words[st.state] || words.unknown)]), st.id)); });
        box.appendChild(ul2); return box;
      }
      kids(box, [head('سجل الشغل', 'كل شغلة وهي واصلة لفين')]);
      if (!ls.length) { box.appendChild(h('p', 'nx-empty', 'لسه مفيش شغل متسجّل')); }
      var ul = h('ul', 'nx-list'); ls.forEach(function (l) { ul.appendChild(tap(kids(h('li', 'nx-job'), [h('strong', '', l.title), h('span', 'nx-line', l.status), h('span', 'nx-line nx-steps', l.doneText), l.reviewer ? h('span', 'nx-flag', l.reviewer) : null]), l.holderId)); }); box.appendChild(ul); return box;
    }
    function meet() {
      var box = h('div', 'nx-body'); kids(box, [head('ابدأ اجتماع', 'اختار لحد ' + MAX_MEET + ' ناس، والباقي على الشاشة')]);
      var t = C.orgTree(feed, now), chips = h('div', 'nx-chips');
      [{ id: 'reem', name: t.reem.name }].concat([].concat.apply([], t.departments.map(function (d) { return d.people.filter(function (p) { return p.lead; }); }))).forEach(function (p) {
        var on = picked.indexOf(p.id) >= 0, b = h('button', 'nx-chip' + (on ? ' on' : ''), (on ? '✓ ' : '') + p.name, { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'data-id': p.id });
        b.addEventListener('click', function () { var i = picked.indexOf(p.id); if (i >= 0) { picked.splice(i, 1); } else if (picked.length < MAX_MEET) { picked.push(p.id); } meetingOn = false; meetingSent = false; render(); }); chips.appendChild(b);
      });
      var go = h('button', 'nx-go', C.meetingWord(!hasHook('meeting') ? 'none' : meetingOn ? true : meetingSent ? false : null, picked.length), { type: 'button' }); if (!picked.length || !hasHook('meeting')) { go.setAttribute('disabled', ''); }
      go.addEventListener('click', function () { if (picked.length) { var ok = call('meeting', [picked.slice()]); meetingOn = ok; meetingSent = !ok; render(); } });
      kids(box, [chips, go]); return box;
    }
    function waitP() {
      var box = h('div', 'nx-body'), ls = C.waitingItems(feed); kids(box, [head('مستنيّنك', 'شغل خلّص مراجعته ومحتاج قرارك')]);
      if (!ls.length) { box.appendChild(h('p', 'nx-empty', 'مفيش حاجة مستنياك دلوقتي')); }
      var ul = h('ul', 'nx-list'); ls.forEach(function (t) { ul.appendChild(kids(h('li', 'nx-job'), [h('strong', '', t.title || 'شغلة'), h('p', '', t.from ? 'جاي من ' + t.from : 'مستني قرارك'), (t.reviewer ? null : h('span', 'nx-flag', 'لسه مفيش مراجع'))])); }); box.appendChild(ul); return box;
    }
    /* Tab title and favicon: a fixed phrase with the working count only, and a status dot (ScreenGlow colours: green working, orange none working, grey when the feed is stale = no number). Each is written only when its value changed, so the tab never flickers. */
    var lastTitle = null, lastDot = null;
    function tabStatus(n) {
      var doc = root.document; if (!doc) { return; }
      var t = n < 0 ? 'مكتب الشغل' : 'مكتب الشغل · ' + n + ' شغّال'; t = root.NextLang ? root.NextLang.tr(t) : t;
      if (t !== lastTitle) { lastTitle = t; doc.title = t; }
      var HX = root.ScreenGlow && root.ScreenGlow.HEX, hex = n < 0 ? 0x94a3b8 : (n > 0 ? (HX ? HX.running : 0x3bd38c) : (HX ? HX.blocked : 0xfb923c)), col = '#' + ('000000' + hex.toString(16)).slice(-6);
      if (col !== lastDot) { lastDot = col; var lk = typeof doc.querySelector === 'function' ? doc.querySelector('link[rel="icon"]') : null; if (lk) { lk.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="' + col + '"/></svg>')); } }
    }
    function render() {
      var cnt = { running: 0, waiting: 0, done: 0, idle: 0 }; C.orgTree(feed, now === opts.now ? now : Date.now()).departments.forEach(function (d) { d.people.forEach(function (p) { cnt[p.state === 'unknown' ? 'idle' : p.state] = (cnt[p.state === 'unknown' ? 'idle' : p.state] || 0) + 1; }); });
      var stripTxt = 'شغّال ' + cnt.running + ' · مستني ' + cnt.waiting + ' · خلّص ' + cnt.done + ' · فاضي ' + cnt.idle + (feed.also && feed.also.length ? ' · كمان شغّالين: ' + feed.also.slice(0, 3).join('، ') + (feed.also.length > 3 ? ' +' + (feed.also.length - 3) : '') : ''); strip.textContent = C.stripText(root.NextLang ? root.NextLang.tr(stripTxt) : stripTxt);
      /* Stale feed: same rule as feedFresh() in office-next.js (updated missing or older than 2 h). A fixed sentence with a number only, no feed text. It is rebuilt on every update, so it goes when a fresh feed arrives. */
      var upd = Date.parse(feed && feed.updated || ''), nowMs = now === opts.now ? now : Date.now();
      var staleFeed = !upd || nowMs - upd > 7200000;
      tabStatus(staleFeed ? -1 : cnt.running);
      if (!upd || nowMs - upd > 7200000) {
        var stTxt = upd ? 'الحالة متوقفة من ' + Math.floor((nowMs - upd) / 3600000) + ' ساعة' : 'الحالة متوقفة', stTr = root.NextLang ? root.NextLang.tr(stTxt) : stTxt;
        var stEl = h('span', 'nx-stale', '', { role: 'img', 'aria-label': stTr }); stEl.appendChild(h('span', 'nx-stale-dot', '', { 'aria-hidden': 'true' })); stEl.appendChild(h('span', 'nx-stale-txt', stTr)); strip.textContent = ''; strip.appendChild(stEl); /* the counts come from a feed older than 2 h, so they are not shown: all zeros would read as a real status, and a third line would sit on the Open-Meteo credit at 360 wide */
      }
      var n = C.waitingForOwner(feed).length; wait.hidden = n === 0; wait.textContent = n ? n + ' مستنيّنك' : 'مفيش مستنّيك'; wait.className = 'nx-wait' + (n ? ' has' : ''); wait.setAttribute('aria-pressed', open === 'wait' ? 'true' : 'false');
      Object.keys(btns).forEach(function (k) { btns[k].setAttribute('aria-pressed', open === k ? 'true' : 'false'); btns[k].className = 'nx-pill' + (open === k ? ' on' : ''); });
      sheet.textContent = '';
      if (!open) { sheet.setAttribute('hidden', ''); return; }
      sheet.removeAttribute('hidden'); var body = { org: org, chat: chat, log: log, meet: meet, wait: waitP }[open](); if (note && (open === 'org' || open === 'chat' || open === 'log')) { body.insertBefore(h('p', 'nx-note', note, { role: 'status' }), body.children[1] || null); } sheet.appendChild(body);
    }
    if (root.addEventListener) { root.addEventListener('o3:select', function (e) { selected = e && e.detail && e.detail.id ? String(e.detail.id) : ''; if (open === 'org') { render(); } }); }
    render();
    return { open: function (k) { open = k; render(); }, update: function (f) { if (firstUpdate) { firstUpdate = false; (f.staff || []).forEach(function (st) { prevStates[String(st.id)] = st.state || 'unknown'; }); } else { trackActivity(f); } feed = f; learn(f); render(); }, state: function () { return { open: open, picked: picked.slice(), meetingOn: meetingOn }; } };
  }
  root.NextUI = { mount: mount };
})(typeof self !== 'undefined' ? self : this);
