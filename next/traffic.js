/* Original, dependency-free local handoff trails. No network, task text or names. */
(function (host) {
  'use strict';
  var KEY = 'office.traffic.v1', HALF = 6 * 3600000, TTL = 48 * 3600000, MAX = 80;
  var KINDS = ['direct', 'leave', 'pass', 'arrive', 'eleave', 'earrive', 'ride'];
  function createStore(storage, now, valid) {
    now = now || Date.now; valid = valid || function () { return true; };
    var rows = [], writable = true;
    function clean(raw) {
      if (!raw || typeof raw.a !== 'string' || typeof raw.b !== 'string' || !valid(raw.a) || !valid(raw.b) || raw.a === raw.b || !Array.isArray(raw.segs) || raw.segs.length > 12) { return null; }
      if (!Number.isFinite(raw.t) || raw.t > now() + 60000 || now() - raw.t > TTL || !Number.isFinite(raw.n) || raw.n <= 0 || raw.n > 10000) { return null; }
      var segs = [];
      for (var i = 0; i < raw.segs.length; i++) {
        var s = raw.segs[i]; if (!s || !Number.isInteger(s.floor) || s.floor < 1 || s.floor > 9 || KINDS.indexOf(s.kind) < 0) { return null; }
        var q = { floor: s.floor, kind: s.kind };
        if (s.kind === 'direct') { q.from = raw.a; q.to = raw.b; }
        if (s.kind === 'leave' || s.kind === 'eleave') { q.from = raw.a; }
        if (s.kind === 'arrive' || s.kind === 'earrive') { q.to = raw.b; }
        if (['leave', 'pass', 'arrive'].indexOf(s.kind) >= 0) { if (s.dir !== 1 && s.dir !== -1) { return null; } q.dir = s.dir; }
        segs.push(q);
      }
      if (!segs.length) { return null; }
      return { a: raw.a, b: raw.b, segs: segs, n: raw.n, t: raw.t };
    }
    function weight(r) { return r.n * Math.pow(0.5, Math.max(0, now() - r.t) / HALF); }
    function prune() { rows = rows.map(clean).filter(Boolean).slice(-MAX); }
    function save() { prune(); try { storage.setItem(KEY, JSON.stringify(rows)); } catch (e) { writable = false; } }
    try { var saved=storage.getItem(KEY)||'[]'; var data = saved.length>160000?[]:JSON.parse(saved); rows = Array.isArray(data) ? data.slice(-MAX).map(clean).filter(Boolean) : []; } catch (e) { writable = false; }
    function record(a, b, segs) {
      var r = clean({ a: a, b: b, segs: segs, n: 1, t: now() }); if (!r) { return false; }
      prune(); var k = JSON.stringify([a, b, r.segs]), old = rows.filter(function (x) { return JSON.stringify([x.a, x.b, x.segs]) === k; })[0];
      if (old) { old.n = Math.min(10000, weight(old) + 1); old.t = now(); } else { rows.push(r); } save(); return true;
    }
    return { record: record, list: function () { prune(); return rows.map(function (r) { return { a: r.a, b: r.b, segs: r.segs, weight: weight(r) }; }); }, clear: function () { rows = []; save(); }, writable: function () { return writable; } };
  }
  function createView(T, store, resolve, parent) {
    var group = null, enabled = true, status = null;
    function dispose() { if (!group) { return; } if (group.parent) { group.parent.remove(group); } group.traverse(function (m) { if (m.geometry) { m.geometry.dispose(); } if (m.material) { m.material.dispose(); } }); group = null; }
    function rebuild(floor, scene, demo) {
      dispose(); group = new T.Group(); group.name = 'handoff-traffic'; scene.add(group); var routes = 0;
      if (!demo && enabled) { store.list().sort(function(a,b){return b.weight-a.weight;}).slice(0,24).forEach(function (r) { var used = false, vertices = [];
        r.segs.forEach(function (s) { if (s.floor !== floor || s.kind === 'ride') { return; } var pts = resolve(s); if (!pts) { return; }
          for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i];
            // Floor markings only, never draw through stair holes, steps or lift car.
            if (Math.abs(a.y || 0) > 0.01 || Math.abs(b.y || 0) > 0.01) { continue; }
            var len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 0.05) { continue; }
            var width = Math.min(0.26, 0.12 + 0.045 * Math.log2(1 + r.weight));
            var dx=(b.x-a.x)/len*width/2, dz=(b.z-a.z)/len*width/2, y=0.018;
            vertices.push(a.x-dz,y,a.z+dx, b.x-dz,y,b.z+dx, b.x+dz,y,b.z-dx, a.x-dz,y,a.z+dx, b.x+dz,y,b.z-dx, a.x+dz,y,a.z-dx); used = true;
          }
        }); if (used) {
          var geo=new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
          var m=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xf08b35,side:T.DoubleSide,transparent:true,opacity:Math.min(0.84,0.62*Math.sqrt(r.weight)),depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
          m.userData.traffic=true;group.add(m);routes++;
        }
      }); }
      if (status) { status.textContent = demo ? 'آثار التسليم مقفولة في العرض التجريبي' : (enabled ? (routes ? 'مسارات تسليم: ' + routes + ' · بتخف مع الوقت' : 'لسه مفيش تسليمات محفوظة على الجهاز ده') : 'آثار التسليم مخفية'); }
      return { routes: routes, meshes: group.children.length };
    }
    if (parent && host.document) {
      var box = host.document.createElement('div'); box.id = 'traffic-note'; box.style.cssText = 'max-width:min(280px,80vw);box-sizing:border-box;background:#070d18f5;color:#fff;border:1px solid #f08b35;border-radius:12px;padding:4px 10px;font:12px/1.5 system-ui;direction:rtl;pointer-events:auto;text-align:center';
      var button = host.document.createElement('button'); button.textContent = 'آثار التسليم'; button.setAttribute('aria-pressed', 'true'); button.style.cssText = 'font:700 12px system-ui;color:#ffb56f;min-height:44px;cursor:pointer';
      status = host.document.createElement('span'); box.appendChild(button); box.appendChild(status); var menu=host.document.getElementById('vwL'); if(menu){box.style.cssText='display:contents';status.hidden=true;menu.appendChild(box);}else{box.style.position='fixed';box.style.left='8px';box.style.bottom='8px';parent.appendChild(box);}
      button.onclick = function () { enabled = !enabled; button.setAttribute('aria-pressed', String(enabled)); if (view.onchange) { view.onchange(); } };
      button.title = 'مسارات محلية لآخر ٤٨ ساعة، أقوى ٢٤ مسار ظاهرين. وزن الحركة بيقل للنص كل ٦ ساعات. مش سجل شامل للشغل.';
    }
    var view = { rebuild: rebuild, dispose: dispose, onchange: null }; return view;
  }
  var api = { createStore: createStore, createView: createView, KEY: KEY, HALF: HALF, TTL: TTL };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { host.OfficeTraffic = api; }
})(typeof window !== 'undefined' ? window : globalThis);
