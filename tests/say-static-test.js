/* Local-only guard for the owner's words. Run: node tests/say-static-test.js  (add "brk" to see the deliberate failure)
   The code that handles the words must not reach the network, must show them with textContent, and no file in the repo may hold the storage key's value. */
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = [];
var src = fs.readFileSync(path.join(root, 'next/office-next.js'), 'utf8');
if (process.argv[2] === 'brk') { src = src.replace('function stCls', "function leak(t){ fetch('/x?'+t); el.innerHTML = t; }\n  function stCls"); }
var a = src.indexOf('var SAY_KEY'), b = src.indexOf('function stCls');
if (a < 0 || b < a) { bad.push('say block not found'); }
else {
  var blk = src.slice(a, b);
  if (/fetch|XMLHttpRequest|sendBeacon|WebSocket|Image\(|\.src\s*=/.test(blk)) { bad.push('say code reaches the network'); }
  if (/innerHTML|insertAdjacentHTML|outerHTML/.test(blk)) { bad.push('say code writes HTML'); }
  if (!/textContent = t/.test(blk)) { bad.push('say text is not set with textContent'); }
  if (/sessionStorage|document\.cookie|indexedDB/.test(blk)) { bad.push('say code uses storage other than localStorage'); }
}
if (/ws\.owner\.say/.test(src.replace(src.slice(a, b), ''))) { bad.push('storage key used outside the say block'); }
var feed = fs.readFileSync(path.join(root, 'feed.json'), 'utf8');
if (/ws\.owner\.say|"say"/.test(feed)) { bad.push('feed.json carries the words or the key'); }
var ui = fs.readFileSync(path.join(root, 'next/combined.html'), 'utf8');
if (/sayT[^;]*(fetch|XMLHttpRequest|sendBeacon)/.test(ui)) { bad.push('dialog sends the words'); }
if (bad.length) { console.error('SAY GUARD FAILED:\n' + bad.join('\n')); process.exit(1); }
console.log('say guard ok: local only, textContent, no network');
