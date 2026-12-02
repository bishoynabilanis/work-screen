/* The real agents on the work screen. Nobody else is shown: the old feed personas that map to no live agent are dropped.
   next/agents.json is a list of { key, role, floor, state, last_active } (or { updated, agents: [...] }), regenerated from the live system.
   Working = last_active under 2 h ago. Anything else is idle. The screen reports "No update" when even the newest sign is older than 2 h. */
(function (root) {
  'use strict';
  var H2 = 2 * 3600 * 1000;
  /* key -> floor, the real short name on the label, g only picks the figure */
  var R = {
    'makkook-builder': [7, 'Makkook builder', 'f'], 'saif-2': [6, 'Saif 2', 'm'],
    'jessica-grammar': [5, 'Jessica grammar producer', 'f'], 'ibrahim': [8, 'Ibrahim', 'm'],
    'yasser': [7, 'Yasser', 'm'], 'daily-short': [2, 'Daily short producer', 'f'],
    'channel-analyst': [3, 'Channel analyst', 'f'], 'tr-package': [1, 'Trend Radar package producer', 'm'],
    'tr-breaking': [1, 'Trend Radar breaking trends', 'f'], 'b2': [7, 'B2', 'f'],
    'jessica-health': [5, 'Jessica health monitor', 'm'], 'posts': [4, 'Posts agent', 'm'],
    'yt-replies': [4, 'YouTube comment replies', 'm'], 'jessica-ideas': [5, 'Jessica improvement ideas', 'f'],
    'worldwide-ai': [6, 'Worldwide AI trends', 'f'], 'ryan': [7, 'Ryan', 'm'],
    'tools-scout': [7, 'Free tools scout', 'm'], 'gmail-review': [6, 'Gmail review', 'f'],
    'sherif': [8, 'Sherif', 'm'], 'reach-head': [3, 'Reach head', 'm'],
    'tiktok-mirror': [2, 'TikTok mirror', 'f'], 'egypt-trends': [6, 'Egypt trends watch', 'm'],
    'local-models': [6, 'Local models watch', 'm'], 'screen-ideas': [7, 'Screen ideas', 'm'],
    'jessica-indexing': [5, 'Jessica indexing monitor', 'f']
  };
  var DEPT = { 1: 'trend', 2: 'video', 3: 'seo', 4: 'content', 5: 'jessica', 6: 'mail', 7: 'tools', 8: 'qa' };
  function iso(ms) { return new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'); }
  /* feed (feed.json) + the agents list -> the feed with the real agents as its only staff. Pure. */
  function build(feed, list, now) {
    var arr = Array.isArray(list) ? list : (list && Array.isArray(list.agents) ? list.agents : []), upd = list && !Array.isArray(list) && Date.parse(list.updated) || 0, newest = 0, staff = [];
    arr.forEach(function (a) {
      var m = a && Object.prototype.hasOwnProperty.call(R, a.key) ? R[a.key] : null; if (!m) { return; }
      var t = Date.parse(a.last_active || '') || 0; if (t > newest) { newest = t; }
      var live = t > 0 && now - t <= H2 && t <= now + 300000;
      staff.push({ id: 'a-' + a.key, name: m[1], title: '', dept: DEPT[m[0]], level: 'member', g: m[2], state: live ? 'running' : '', time: t ? iso(t) : '' });
    });
    var out = Object.assign({}, feed, { staff: staff, handoffs: [], tasks: [], roster: true });
    out.updated = iso(upd || newest || 0);
    return out;
  }
  function load(feed) {
    if (typeof fetch !== 'function') { return Promise.resolve(feed); }
    return fetch('agents.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error('agents ' + r.status); } return r.json(); })
      .catch(function () { return []; }).then(function (l) { return build(feed, l, Date.now()); });
  }
  var api = { build: build, load: load, ROSTER: R, DEPT: DEPT };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextRoster = api; }
})(typeof self !== 'undefined' ? self : this);
