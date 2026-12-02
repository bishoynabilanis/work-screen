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
    /* A real chain, not random pairs: the working people of the floor are put in a fixed order (by id). The person who just received the work does it at his own desk and hands it to the NEXT one in the order;
       the chain starts again at the first person after the last. s.last is the one who holds the work now. */
    /* When the caller gives real task pairs (ctx.pairs), a free task pair is walked first: the giver hands to the person who is next on the task's chain. With no free pair the background chain below keeps the office alive (ambient walks, follow:false). */
    if (Array.isArray(ctx.pairs)) {
      var ok = ctx.pairs.filter(function (q) { return !ctx.busy[q.from] && !ctx.busy[q.to] && ctx.staff.some(function (p) { return (p.id === q.from || p.id === q.to) && p.floor === ctx.curFloor; }); });
      var q0 = pick(ok, rnd);
      if (q0) { return { from: q0.from, to: q0.to, prev: q0.prev || null, head: q0.head || q0.from }; }
    }
    var order = ctx.staff.filter(function (p) { return p.floor === ctx.curFloor && p.running; }).sort(function (x, y) { return String(x.id) < String(y.id) ? -1 : (String(x.id) > String(y.id) ? 1 : 0); });
    if (order.length < 2) { s.last = null; s.giver = null; return null; }
    var at = -1; order.forEach(function (p, i) { if (p.id === s.last) { at = i; } });
    var prev = at >= 0 ? order[at] : null, from = prev || order[0], to = order[((at >= 0 ? at : 0) + 1) % order.length];
    if (ctx.busy[from.id] || ctx.busy[to.id] || from.id === to.id) { s.next = now + 1500; return null; }
    var giver = prev ? s.giver || null : null; s.last = to.id; s.giver = from.id;
    return { from: from.id, to: to.id, prev: giver, head: order[0].id };
  }
  var api = { start: start, tick: tick, STEPS: STEPS, MIN_GAP: MIN_GAP, MAX_GAP: MAX_GAP, MAX_ACTIVE: MAX_ACTIVE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextWork = api; }
})(typeof self !== 'undefined' ? self : this);
