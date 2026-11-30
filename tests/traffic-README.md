# Idea 85: local handoff floor trails

Original code, no packages, services or paid assets. Main feature entry points are next/combined.html and next/index.html.

Only a new feed chain completion that produces a walk is eligible. A route is stored when that outbound walk finishes, not on startup, repeated feed polling, a return walk, manual walk, or demo. This is browser-local observed screen activity, not a complete company audit trail. Closing the screen misses events. Counts do not sync between devices.

Data: roster IDs, floor/route enums, a timestamp and decayed numeric counter only. No names, task descriptions, conversations, credentials or location data. Schema validates on load; 80 routes maximum, only strongest 24 shown, one draw call per shown route. Weight halves every 6h and expires after 48h. Blocked storage falls back to in-memory operation. Geometry/materials dispose when rebuilt. Markings avoid sloped stair segments and ride segments. Hide/show is under the existing camera menu. No new always-visible phone chrome.

Checks:

```
node tests/traffic-test.js
python3 -m http.server 8805
# Open tests/traffic-browser.html, all seven rows must PASS.
```

The browser integration test changes only its local test browser and supplies an explicitly synthetic two-person feed. Never pass its results off as live work. Screenshots with seeded counters must carry TEST FIXTURE.

Deliberate break check: copy next/traffic.js outside the tree, replace the Math.pow half-life expression in weight() with 1, then run the same node test with TRAFFIC_MODULE set to that absolute copy path. It must exit 1 at the decay assertion. To break browser completion recording, replace trafficComplete(w) at the endLeg hook with a no-op in a disposable copy; the completed-route assertion must fail.

Known unrelated base failure: next/test-pillmap.html on untouched f949ec7 fails floor 8's every-in-frame-label test due to noroom. This patch does not alter pill layout. Real iPhone FPS/heat not measured.
