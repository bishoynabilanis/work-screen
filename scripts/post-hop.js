/* Agents call this when they finish a step and pass work on, so the screen can show the walk.
     node scripts/post-hop.js <task-slug> <from> <to> <role>
     role: maker | review1 .. review5 | manager      (use "owner" as <to> when it goes to the owner; "reem" for the manager)
   Posts one JSON line {task,from,to,role,state:"done"} to the status topic in app.js. Nothing else is sent: no title, no text, no job name.
   --dry prints the line and sends nothing. Exit 0 = posted (or dry ok), 1 = rejected by the same rules update-feed.js applies, 2 = network error. */
'use strict';
var fs = require('fs'), path = require('path');
var U = require('./update-feed.js');
function build(task, from, to, role) {
  var line = JSON.stringify({ task: String(task || ''), from: String(from || ''), to: String(to || ''), role: String(role || ''), state: 'done' });
  var wire = JSON.stringify({ event: 'message', message: line, time: 1 });
  var hops = U.parseHops(wire);
  if (hops.length !== 1 || hops[0].from === hops[0].to) { return null; }
  return line;
}
module.exports = { build: build };
if (require.main === module) {
  var a = process.argv.slice(2), dry = a.indexOf('--dry') >= 0; a = a.filter(function (x) { return x !== '--dry'; });
  var line = a.length === 4 ? build(a[0], a[1], a[2], a[3]) : null;
  if (!line) { console.error('rejected: use <task-slug a-z0-9-> <from> <to> <maker|review1..review5|manager>'); process.exit(1); }
  if (dry) { console.log(line); process.exit(0); }
  var m = /var STATUS_BASE = '(https:\/\/ntfy\.sh\/[A-Za-z0-9_-]{8,80})'/.exec(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'));
  if (!m) { console.error('no status topic in app.js'); process.exit(2); }
  fetch(m[1], { method: 'POST', body: line }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } console.log('posted'); }).catch(function (e) { console.error('post failed: ' + e.message); process.exit(2); });
}
