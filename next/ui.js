/* New screen, dark panels. Needs ui-core.js first. Mount: NextUI.mount(document.getElementById('nx-ui'), { feed: feedObject, hooks: { focus(id), meeting(ids), setFloor(n) } }).
   Hooks default to window.Office3D when it exists. Text is built with textContent only. Panels: org chart, team chat, work log, start a meeting, waiting for you. */
(function (root) {
  'use strict';
  var C = root.NextUICore, MAX_MEET = 6;
  function h(tag, cls, text, attrs) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text != null) { e.textContent = text; } if (attrs) { Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); } return e; }
  function kids(p, a) { a.forEach(function (c) { if (c) { p.appendChild(c); } }); return p; }
  function mount(host, opts) {
    var feed = opts.feed, hooks = opts.hooks || {}, O3 = root.Office3D || {}, now = opts.now || Date.now(), open = '', picked = [], meetingOn = false, selected = '';
    function call(n, a) { var f = hooks[n] || O3[n === 'focus' ? 'focus' : n === 'setFloor' ? 'setFloor' : 'meeting']; if (typeof f === 'function') { try { f.apply(O3, a); } catch (e) { /* a scene hook never breaks the panels */ } } }
    var bar = h('div', 'nx-bar'), sheet = h('section', 'nx-sheet', null, { hidden: '', 'aria-live': 'polite' });
    var PANELS = [['org', 'الهيكل'], ['chat', 'شات الفريق'], ['log', 'سجل الشغل'], ['meet', 'ابدأ اجتماع']], btns = {};
    PANELS.forEach(function (p) { var b = h('button', 'nx-pill', p[1], { type: 'button', 'data-panel': p[0], 'aria-pressed': 'false' }); b.addEventListener('click', function () { toggle(p[0]); }); btns[p[0]] = b; bar.appendChild(b); });
    var wait = h('button', 'nx-wait', '', { type: 'button', 'data-panel': 'wait' }); wait.addEventListener('click', function () { toggle('wait'); }); bar.appendChild(wait);
    host.textContent = ''; kids(host, [bar, sheet]);
    function toggle(k) { open = open === k ? '' : k; render(); }
    function head(title, sub) { var x = h('button', 'nx-x', '×', { type: 'button', 'aria-label': 'قفل' }); x.addEventListener('click', function () { open = ''; render(); }); return kids(h('div', 'nx-head'), [kids(h('div'), [h('h2', '', title), sub ? h('p', 'nx-sub', sub) : null]), x]); }
    function person(p, extra) {
      var b = h('button', 'nx-card' + (p.id === selected ? ' sel' : ''), null, { type: 'button', 'data-id': p.id });
      kids(b, [h('strong', '', p.name), h('span', 'nx-role', p.role || ''), kids(h('span', 'nx-st ' + p.state), [h('i', 'dot', '', { 'aria-hidden': 'true' }), h('span', '', p.stateText)])]);
      if (extra) { b.addEventListener('click', extra); }
      return b;
    }
    function org() {
      var t = C.orgTree(feed, now), box = h('div', 'nx-body');
      kids(box, [head('الهيكل', 'اضغط على أي حد يوصّلك لمكانه')]);
      kids(box, [kids(h('div', 'nx-top'), [person({ id: 'owner', name: t.owner.name, role: t.owner.role, state: 'done', stateText: 'صاحب القرار' }), person({ id: 'reem', name: t.reem.name, role: t.reem.role, state: 'running', stateText: 'شغّالة' }, function () { selected = 'reem'; call('focus', ['reem']); render(); })])]);
      t.departments.forEach(function (d) {
        var g = h('div', 'nx-dept'); kids(g, [kids(h('h3'), [h('span', '', d.name), h('em', '', 'الدور ' + d.floor)])]);
        var row = h('div', 'nx-row'); d.people.forEach(function (p) { row.appendChild(person(p, function () { selected = p.id; call('setFloor', [d.floor]); call('focus', [p.id]); render(); })); }); g.appendChild(row); box.appendChild(g);
      });
      return box;
    }
    function chat() {
      var box = h('div', 'nx-body'), ls = C.chatLines(feed); kids(box, [head('شات الفريق', 'تسليمات الشغل بين الناس، بجمل ثابتة')]);
      if (!ls.length) { box.appendChild(h('p', 'nx-empty', 'لسه مفيش تسليمات النهارده')); }
      var ul = h('ul', 'nx-list'); ls.slice(0, 30).forEach(function (l) { ul.appendChild(kids(h('li', 'nx-msg'), [kids(h('div', 'nx-who'), [h('strong', '', l.fromName), h('span', 'nx-arrow', ' ← ', { 'aria-hidden': 'true' }), h('span', '', l.toName)]), h('p', '', l.text), l.title ? h('span', 'nx-tag', l.title) : null])); }); box.appendChild(ul); return box;
    }
    function log() {
      var box = h('div', 'nx-body'), ls = C.workLog(feed); kids(box, [head('سجل الشغل', 'كل شغلة وهي واصلة لفين')]);
      if (!ls.length) { box.appendChild(h('p', 'nx-empty', 'لسه مفيش شغل متسجّل')); }
      var ul = h('ul', 'nx-list'); ls.forEach(function (l) { var pct = l.steps ? Math.round(l.done / l.steps * 100) : 0; ul.appendChild(kids(h('li', 'nx-job'), [h('strong', '', l.title), h('p', '', l.status), kids(h('div', 'nx-track', null, { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': l.title + ': ' + l.status }), [h('span', 'nx-fill', '', { style: 'width:' + pct + '%' })]), l.reviewer ? h('span', 'nx-flag', l.reviewer) : null])); }); box.appendChild(ul); return box;
    }
    function meet() {
      var box = h('div', 'nx-body'); kids(box, [head('ابدأ اجتماع', 'اختار لحد ' + MAX_MEET + ' ناس، والباقي على الشاشة')]);
      var t = C.orgTree(feed, now), chips = h('div', 'nx-chips');
      [{ id: 'reem', name: t.reem.name }].concat([].concat.apply([], t.departments.map(function (d) { return d.people.filter(function (p) { return p.lead; }); }))).forEach(function (p) {
        var on = picked.indexOf(p.id) >= 0, b = h('button', 'nx-chip' + (on ? ' on' : ''), (on ? '✓ ' : '') + p.name, { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'data-id': p.id });
        b.addEventListener('click', function () { var i = picked.indexOf(p.id); if (i >= 0) { picked.splice(i, 1); } else if (picked.length < MAX_MEET) { picked.push(p.id); } meetingOn = false; render(); }); chips.appendChild(b);
      });
      var go = h('button', 'nx-go', meetingOn ? 'الاجتماع شغّال' : 'ابدأ الاجتماع (' + picked.length + ')', { type: 'button' }); if (!picked.length) { go.setAttribute('disabled', ''); }
      go.addEventListener('click', function () { if (picked.length) { meetingOn = true; call('meeting', [picked.slice()]); render(); } });
      kids(box, [chips, go]); return box;
    }
    function waitP() {
      var box = h('div', 'nx-body'), ls = C.waitingForOwner(feed); kids(box, [head('مستنيّنك', 'شغل خلّص مراجعته ومحتاج قرارك')]);
      if (!ls.length) { box.appendChild(h('p', 'nx-empty', 'مفيش حاجة مستنياك دلوقتي')); }
      var ul = h('ul', 'nx-list'); ls.forEach(function (t) { ul.appendChild(kids(h('li', 'nx-job'), [h('strong', '', t.title || 'شغلة'), h('p', '', 'ريم سلّمتها ليك'), (C.hasReviewer(t) ? null : h('span', 'nx-flag', 'لسه مفيش مراجع'))])); }); box.appendChild(ul); return box;
    }
    function render() {
      var n = C.waitingForOwner(feed).length; wait.textContent = n ? n + ' مستنيّنك' : 'مفيش مستنّيك'; wait.className = 'nx-wait' + (n ? ' has' : ''); wait.setAttribute('aria-pressed', open === 'wait' ? 'true' : 'false');
      Object.keys(btns).forEach(function (k) { btns[k].setAttribute('aria-pressed', open === k ? 'true' : 'false'); btns[k].className = 'nx-pill' + (open === k ? ' on' : ''); });
      sheet.textContent = '';
      if (!open) { sheet.setAttribute('hidden', ''); return; }
      sheet.removeAttribute('hidden'); sheet.appendChild({ org: org, chat: chat, log: log, meet: meet, wait: waitP }[open]());
    }
    if (root.addEventListener) { root.addEventListener('o3:select', function (e) { selected = e && e.detail && e.detail.id ? String(e.detail.id) : ''; if (open === 'org') { render(); } }); }
    render();
    return { open: function (k) { open = k; render(); }, update: function (f) { feed = f; render(); }, state: function () { return { open: open, picked: picked.slice(), meetingOn: meetingOn }; } };
  }
  root.NextUI = { mount: mount };
})(typeof self !== 'undefined' ? self : this);
