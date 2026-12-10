/* Freshness of the public work feed, for sweeps that watch the live site. Two clocks, kept apart on purpose:
   - generatedAt: update-feed.js stamps it with the generation wall-clock on every run. When a sweep fetches the live
     feed.json over the public URL and finds a recent generatedAt, that proves BOTH generation and live publication worked
     (this exact copy reached the live site). generatedAt is never a claim about worker activity, and a generatedAt read
     from a local or pre-deploy file says nothing about publication.
   - updated (pre-existing): the newest worker activity observed inside the data. It legitimately trails wall-clock in
     quiet periods; it is content freshness, never pipeline health.
   classify({ fetched, generatedAt, updated, nowMs }) -> { state, reason }:
   unavailable  the live file could not be fetched or parsed at all
   stale        no generation marker, or the marker is older than FRESH_MS: the pipeline is not publishing
   quiet-live   generation is fresh but updated is older than FRESH_MS: healthy pipeline, quiet workers (NOT an alert)
   live         both fresh
   FRESH_MS is the single threshold, shared by both clocks (45 min: roster pushes land about every 20 min). */
'use strict';
var FRESH_MS = 45 * 60000;
function parseT(s) { var t = Date.parse(s); return isFinite(t) ? t : 0; }
function classify(o) {
  o = o || {};
  var now = typeof o.nowMs === 'number' ? o.nowMs : Date.now();
  if (o.fetched === false) { return { state: 'unavailable', reason: 'feed.json could not be fetched or parsed' }; }
  var gen = parseT(o.generatedAt);
  if (!gen) { return { state: 'stale', reason: 'no generation marker (generatedAt missing or unreadable)' }; }
  if (now - gen > FRESH_MS) { return { state: 'stale', reason: 'last generation ' + Math.floor((now - gen) / 60000) + ' min ago' }; }
  var upd = parseT(o.updated);
  if (!upd || now - upd > FRESH_MS) { return { state: 'quiet-live', reason: 'pipeline live; no worker activity for ' + (upd ? Math.floor((now - upd) / 60000) + ' min' : 'an unknown time') }; }
  return { state: 'live', reason: 'live' };
}
module.exports = { classify: classify, FRESH_MS: FRESH_MS };
