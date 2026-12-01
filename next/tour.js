/* Workers tour: the camera visits each working person for a few seconds, then returns to the TV board. Pure state machine, no DOM, tested in tests/tour-test.js.
   Who counts as working is decided by the caller (same 2h rule as the panels). */
(function (root) {
  'use strict';
  var HOLD = 5000, TV_HOLD = 6000;
  function order(ids, floorOf, timeOf) {
    return ids.slice().sort(function (a, b) { return (floorOf(a) - floorOf(b)) || (timeOf(b) - timeOf(a)) || (a < b ? -1 : 1); });
  }
  function start(ids, now) { return ids.length ? { phase: 'visit', list: ids.slice(), i: 0, t: now, entered: false } : { phase: 'tv', list: [], i: 0, t: now, entered: false }; }
  /* Returns { state, act } where act is null, { type: 'visit', id }, { type: 'tv' } or { type: 'end' }. isWorking(id) is checked at each step, so someone who stopped is skipped. */
  function tick(s, now, isWorking) {
    if (!s || s.phase === 'idle') { return { state: s, act: null }; }
    if (s.phase === 'visit') {
      while (s.i < s.list.length && !isWorking(s.list[s.i])) { s.i++; s.t = now; s.entered = false; }
      if (s.i >= s.list.length) { s.phase = 'tv'; s.t = now; s.entered = false; return tick(s, now, isWorking); }
      if (!s.entered) { s.entered = true; s.t = now; return { state: s, act: { type: 'visit', id: s.list[s.i] } }; }
      if (now - s.t >= HOLD) { s.i++; s.entered = false; return tick(s, now, isWorking); }
      return { state: s, act: null };
    }
    if (s.phase === 'tv') {
      if (!s.entered) { s.entered = true; s.t = now; return { state: s, act: { type: 'tv' } }; }
      if (now - s.t >= TV_HOLD) { s.phase = 'idle'; return { state: s, act: { type: 'end' } }; }
    }
    return { state: s, act: null };
  }
  var api = { order: order, start: start, tick: tick, HOLD: HOLD, TV_HOLD: TV_HOLD };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextTour = api; }
})(typeof self !== 'undefined' ? self : this);
