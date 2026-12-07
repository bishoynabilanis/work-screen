/* The screen remembers the last floor and camera view across reloads (this browser only, localStorage). Two values, both checked on the way in and on the way out:
   a floor that is a whole number from 1 to 9, and a view name from the fixed list of the Camera menu. Anything else (corrupt, edited, free text) reads as "nothing stored".
   The URL always wins: office-next.js reads this only when the address has no ?f and no ?v. Nothing is sent anywhere. Remember.read() -> { floor, preset }, Remember.save(floor, preset). */
(function (root) {
  'use strict';
  var KF = 'ws-floor', KV = 'ws-preset', PRESETS = ['building', 'work', 'tv', 'top', 'stairs', 'lounge', 'entrance', 'tvside', 'corner', 'owner', 'door', 'desk', 'lift'];
  function store() { try { return root.localStorage; } catch (e) { return null; } }
  function okFloor(s) { return typeof s === 'string' && /^[1-9]$/.test(s) ? +s : null; }
  function okPreset(s) { return typeof s === 'string' && PRESETS.indexOf(s) >= 0 ? s : null; }
  function read(st) {
    st = st || store(); if (!st) { return { floor: null, preset: null }; }
    var f = null, v = null; try { f = okFloor(st.getItem(KF)); v = okPreset(st.getItem(KV)); } catch (e) { /* storage blocked */ }
    return { floor: f, preset: v };
  }
  function save(floor, preset, st) {
    st = st || store(); if (!st) { return false; }
    try {
      if (floor != null && okFloor(String(floor)) != null) { st.setItem(KF, String(floor)); }
      if (preset != null && okPreset(String(preset)) != null) { st.setItem(KV, String(preset)); }
    } catch (e) { return false; }
    return true;
  }
  var api = { read: read, save: save, PRESETS: PRESETS, KF: KF, KV: KV };
  root.Remember = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
})(typeof self !== 'undefined' ? self : this);
