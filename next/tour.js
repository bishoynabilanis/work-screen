/* Workers tour: one worker on a floor, hold, slow move to that floor's TV board, hold, then a DIFFERENT floor, and round again for ever. Pure state machine, no DOM, tested in tests/tour-test.js.
   The caller says who is working now (same 2h rule as the panels) and which floor each person is on. Each pass over the floors picks the next worker on each floor, so the loop shows everybody in turn. */
(function (root) {
  'use strict';
  var HOLD = 7000, TV_HOLD = 12000;
  function byFloor(ids, floorOf) {
    var m = {}; ids.forEach(function (id) { var f = floorOf(id) || 0; (m[f] = m[f] || []).push(id); });
    var fl = Object.keys(m).map(Number).sort(function (a, b) { return a - b; });
    fl.forEach(function (f) { m[f].sort(); });
    return { floors: fl, map: m };
  }
  function start(now) { return { phase: 'pick', floor: -1, cycle: 0, id: null, t: now, entered: false }; }
  /* Returns { state, act } where act is null, { type: 'visit', id } or { type: 'tv' }. The tour never ends: the caller stops it. */
  function tick(s, now, working, floorOf) {
    if (!s) { return { state: s, act: null }; }
    if (s.phase === 'pick') {
      var g = byFloor(working(), floorOf);
      if (!g.floors.length) { s.phase = 'tv'; s.id = null; s.entered = false; s.t = now; return tick(s, now, working, floorOf); }
      var nf = null; for (var i = 0; i < g.floors.length; i++) { if (g.floors[i] > s.floor) { nf = g.floors[i]; break; } }
      if (nf === null) { nf = g.floors[0]; s.cycle++; }
      var list = g.map[nf]; s.floor = nf; s.id = list[s.cycle % list.length]; s.phase = 'visit'; s.entered = true; s.t = now;
      return { state: s, act: { type: 'visit', id: s.id } };
    }
    if (s.phase === 'visit') {
      if (now - s.t >= HOLD || !working().some(function (x) { return x === s.id; })) { s.phase = 'tv'; s.entered = false; s.t = now; return tick(s, now, working, floorOf); }
      return { state: s, act: null };
    }
    if (s.phase === 'tv') {
      if (!s.entered) { s.entered = true; s.t = now; return { state: s, act: { type: 'tv' } }; }
      if (now - s.t >= TV_HOLD) { s.phase = 'pick'; return tick(s, now, working, floorOf); }
    }
    return { state: s, act: null };
  }
  var api = { byFloor: byFloor, start: start, tick: tick, HOLD: HOLD, TV_HOLD: TV_HOLD };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextTour = api; }
})(typeof self !== 'undefined' ? self : this);
