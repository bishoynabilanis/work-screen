/* Work cycle chooser for the work screen. Every walk on the viewed floor now tells one work step:
   1 take a task from the board, 2 sit and work on it, 3 carry it to the next person (handoff), 4 walk back with the result.
   Only people the live status says are working start a cycle, so nobody walks "for nothing". Pure chooser, no DOM, tested in tests/workcycle-test.js.
   The caller (office-next.js startWork) does the walking. No text from the feed is used: the steps use fixed phrases. */
(function (root) {
  'use strict';
  var MIN_GAP = 7000, MAX_GAP = 14000, MAX_ACTIVE = 2;
  var STEPS = ['board', 'carry', 'work', 'handoff', 'return'];
  function start(now) { return { next: now + 2500 }; }
  function pick(arr, rnd) { return arr.length ? arr[Math.floor(rnd() * arr.length) % arr.length] : null; }
  /* ctx: { staff: [{id, floor, dept, running}], curFloor, busy: {id: true}, active: n, rnd }  returns { from, to } or null */
  function tick(s, now, ctx) {
    if (now < s.next) { return null; }
    var rnd = ctx.rnd || Math.random; s.next = now + MIN_GAP + rnd() * (MAX_GAP - MIN_GAP);
    if (ctx.active >= MAX_ACTIVE || !ctx.curFloor) { return null; }
    var here = ctx.staff.filter(function (p) { return p.floor === ctx.curFloor && !ctx.busy[p.id]; });
    var from = pick(here.filter(function (p) { return p.running; }), rnd); if (!from) { return null; }
    var others = here.filter(function (p) { return p.id !== from.id; });
    var to = pick(others.filter(function (p) { return p.dept && p.dept === from.dept; }), rnd) || pick(others, rnd);
    if (!to) { return null; }
    return { from: from.id, to: to.id };
  }
  var api = { start: start, tick: tick, STEPS: STEPS, MIN_GAP: MIN_GAP, MAX_GAP: MAX_GAP, MAX_ACTIVE: MAX_ACTIVE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextWork = api; }
})(typeof self !== 'undefined' ? self : this);
