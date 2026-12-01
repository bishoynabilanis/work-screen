/* Ambient movement: every few seconds somebody on the floor you are looking at gets up, walks to a colleague (same floor, the stairs, or the lift for 3+ floors), stays a moment and walks back.
   Pure chooser, no DOM, tested in tests/wander-test.js. The caller does the walking (startWalk with ambient:true: no paper, no bubble, no traffic count). */
(function (root) {
  'use strict';
  var MIN_GAP = 6000, MAX_GAP = 12000, MAX_ACTIVE = 2;
  function start(now) { return { next: now + 3000 }; }
  function pick(arr, rnd) { return arr.length ? arr[Math.floor(rnd() * arr.length) % arr.length] : null; }
  /* ctx: { staff: [{id, floor}], curFloor, busy: {id: true}, active: n, rnd }  returns { from, to, lift } or null */
  function tick(s, now, ctx) {
    if (now < s.next) { return null; }
    var rnd = ctx.rnd || Math.random; s.next = now + MIN_GAP + rnd() * (MAX_GAP - MIN_GAP);
    if (ctx.active >= MAX_ACTIVE || !ctx.curFloor) { return null; }
    var free = ctx.staff.filter(function (p) { return !ctx.busy[p.id]; });
    var here = free.filter(function (p) { return p.floor === ctx.curFloor; });
    var from = pick(here, rnd); if (!from) { return null; }
    var r = rnd(), to = null;
    if (r < 0.55) { to = pick(here.filter(function (p) { return p.id !== from.id; }), rnd); }
    else if (r < 0.8) { to = pick(free.filter(function (p) { return Math.abs(p.floor - from.floor) >= 3; }), rnd); }
    if (!to) { to = pick(free.filter(function (p) { return p.id !== from.id && p.floor !== from.floor && Math.abs(p.floor - from.floor) < 3; }), rnd) || pick(here.filter(function (p) { return p.id !== from.id; }), rnd); }
    if (!to) { return null; }
    return { from: from.id, to: to.id, lift: Math.abs(to.floor - from.floor) >= 3 };
  }
  var api = { start: start, tick: tick, MIN_GAP: MIN_GAP, MAX_GAP: MAX_GAP, MAX_ACTIVE: MAX_ACTIVE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextWander = api; }
})(typeof self !== 'undefined' ? self : this);
