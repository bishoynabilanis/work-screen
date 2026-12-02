/* Live status overlay for the new screen. The old screen read the public status stream in the browser; the new one only read feed.json, so most people showed no state.
   Only fixed things are used from the stream: an id or name to find the person, and a state word from a fixed list. No free text from it is ever kept or shown. */
(function (root) {
  'use strict';
  var URL_BASE = 'https://ntfy.sh/wsfeed-bishoy-0284a9cccdca36e35f4d30fb/json?poll=1&since=';
  /* Real agent id on the stream -> staff slot in feed.json. Same table the old screen used (app.js AGENT_AL). */
  var ALIAS = { scout: 't5', majed: 't5', 'jessica-dev': 'j2', security: 'q14', sherif: 'q14', 'yt-replies': 'c4', mahmoud: 'c4', tiktok: 'v1', dina: 'v1', rasha: 'j4', walid: 'm5', yasmin: 'm1', salwa: 't4', omar: 't1', tarek: 'j3', noha: 'j1', kamel: 'r2', saif: 'm3' };
  var STATES = Object.assign(Object.create(null), { work: 'running', start: 'running', running: 'running', done: 'done', blocked: 'blocked', error: 'blocked' });
  var WINDOW_MS = 24 * 3600 * 1000;
  /* One stream line -> { slot, state, ms } or null. Never keeps any text field. */
  function parseLine(raw, staff, now) {
    var m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
    if (!m || m.event !== 'message' || typeof m.message !== 'string' || !(m.time > 0)) { return null; }
    var b; try { b = JSON.parse(m.message); } catch (e) { return null; }
    if (!b || typeof b !== 'object' || b.task !== undefined) { return null; }
    var st = typeof b.state === 'string' ? STATES[b.state] : undefined; if (!st) { return null; }
    var ms = m.time * 1000; if (ms > now + 300000 || now - ms > WINDOW_MS) { return null; }
    var id = typeof b.id === 'string' ? b.id.slice(0, 40) : '', slot = '', i;
    if (id && Object.prototype.hasOwnProperty.call(ALIAS, id)) { slot = ALIAS[id]; }
    for (i = 0; !slot && i < staff.length; i++) { if (id && String(staff[i].id) === id) { slot = id; } }
    var nm = typeof b.name === 'string' ? b.name.replace(/\s*\(.*$/, '').trim() : '';
    for (i = 0; !slot && nm && i < staff.length; i++) { if (String(staff[i].name).replace(/\s*\(.*$/, '').trim() === nm) { slot = String(staff[i].id); } }
    if (!slot || !staff.some(function (s) { return String(s.id) === slot; })) {
      /* A real agent with no desk: kept for the "also working" strip, by a cleaned short name only. */
      var who = (nm || id).replace(/[^0-9A-Za-z\u0600-\u06FF _-]/g, '').trim().slice(0, 20);
      return who ? { slot: '', who: who, state: st, ms: ms } : null;
    }
    return { slot: slot, state: st, ms: ms };
  }
  /* Newest line per slot wins, but never over a newer feed.json time. Mutates and returns feed. Returns the number of people changed in feed.live. */
  function overlay(feed, lines, now) {
    var staff = (feed && feed.staff) || [], best = {}, n = 0;
    if (feed && feed.roster) { feed.also = []; return 0; } /* the roster is the real agents with their own last activity: no overlay, no names from the old stream */
    var also = {};
    (lines || []).forEach(function (raw) {
      var p = parseLine(raw, staff, now); if (!p) { return; }
      if (!p.slot) { if (!also[p.who] || p.ms > also[p.who].ms) { also[p.who] = p; } return; }
      if (!best[p.slot] || p.ms > best[p.slot].ms) { best[p.slot] = p; }
    });
    feed.also = Object.keys(also).map(function (k) { return also[k]; }).filter(function (p) { return p.state === 'running' && now - p.ms <= 2 * 3600000; }).map(function (p) { return p.who; });
    staff.forEach(function (s) {
      var p = best[String(s.id)]; if (!p) { return; }
      if (p.ms >= (Date.parse(s.time) || 0)) { s.state = p.state; s.time = new Date(p.ms).toISOString().replace(/\.\d+Z$/, 'Z'); s.fromLive = true; n++; }
    });
    return n;
  }
  var cache = [], timer = null, last = 0;
  function load(cb) {
    if (typeof fetch !== 'function') { return; }
    fetch(URL_BASE + '24h', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      cache = t.split('\n').filter(function (l) { return l; }); last = Date.now(); if (cb) { cb(); }
    }).catch(function () { /* keep the old lines */ });
  }
  function start(onChange) { load(onChange); if (timer) { return; } timer = setInterval(function () { if (!(typeof document !== 'undefined' && document.hidden)) { load(onChange); } }, 20000); }
  var api = { parseLine: parseLine, overlay: overlay, ALIAS: ALIAS, start: start, apply: function (feed) { return overlay(feed, cache, Date.now()); }, _lines: function () { return cache; } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextLive = api; }
})(typeof self !== 'undefined' ? self : this);
