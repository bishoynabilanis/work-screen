/* Feed retry for an unattended screen. When the first feed.json load fails (offline, deploy gap), the page shows its "can't load" line and used to stay that way.
   FeedRetry.start() asks for feed.json again every 30 s (only feed.json, never while the tab is hidden) and reloads the page once it answers.
   A session cap of 3 reloads stops a loop if the feed answers but the page still cannot start. Nothing is stored except that counter. */
(function (root) {
  'use strict';
  var DEFAULT_MS = 30000, MAX_RELOADS = 3, KEY = 'nx-feed-retry';
  function pickMs(search) { var m = /[?&]retryms=(\d+)(&|$)/.exec(search || ''); var n = m ? +m[1] : 0; return n >= 200 && n <= 60000 ? n : DEFAULT_MS; }
  function start(o) {
    var busy = false, fired = false, st = o.store;
    function count() { try { return +(st && st.getItem(KEY)) || 0; } catch (e) { return 0; } }
    function bump() { try { if (st) { st.setItem(KEY, String(count() + 1)); } } catch (e) { /* ignore */ } }
    function tick() {
      if (busy || fired || (o.doc && o.doc.hidden) || count() >= MAX_RELOADS) { return Promise.resolve(false); }
      busy = true;
      return o.fetch(o.url + (o.url.indexOf('?') < 0 ? '?' : '&') + 't=' + o.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.json(); }).then(function (j) {
        busy = false; if (!j || !j.staff) { return false; }
        fired = true; bump(); o.reload(); return true;
      }, function () { busy = false; return false; });
    }
    var id = o.setInterval(tick, o.ms || DEFAULT_MS);
    return { tick: tick, stop: function () { o.clearInterval(id); } };
  }
  var api = { start: start, pickMs: pickMs, DEFAULT_MS: DEFAULT_MS, MAX_RELOADS: MAX_RELOADS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.FeedRetry = api; }
})(typeof window !== 'undefined' ? window : this);
