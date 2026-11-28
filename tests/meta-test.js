/* Idea 59 test. Run: node tests/meta-test.js   (META_BAD=1 node tests/meta-test.js must FAIL)
   Reads index.html and og-card.jpg. Checks: robots is noindex,nofollow; og:title, og:description, og:image, og:url exist; the image address is https on the Pages address of this repo and points to a file that exists; that file is a JPEG of exactly 1200x630 and under 300 KB (WhatsApp is picky above that); the text has no digits and no data words (a card must never carry counts or live data); the description and title do not use the words for late, stale or decision; nothing links to Engineer or Jessica. */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (process.env.META_BAD) { html = html.replace('noindex,nofollow', 'index,follow').replace(/<meta property="og:image" [^>]*>/, '').replace(/og:description" content="[^"]*"/, 'og:description" content="12 شغلة متأخرة"'); }
var head = html.slice(0, html.indexOf('</head>')), bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
function meta(attr, name) { var m = head.match(new RegExp('<meta\\s+' + attr + '="' + name + '"\\s+content="([^"]*)"')); return m ? m[1] : null; }
chk(meta('name', 'robots') === 'noindex,nofollow', 'robots is noindex,nofollow');
var t = meta('property', 'og:title'), d = meta('property', 'og:description'), im = meta('property', 'og:image'), u = meta('property', 'og:url');
chk(!!t && !!d && !!im && !!u, 'og:title, og:description, og:image and og:url are all there');
var BASE = 'https://bishoynabilanis.github.io/work-screen/';
chk(u === BASE, 'og:url is the Pages address');
chk(!!im && im.indexOf(BASE) === 0 && /\.jpg$/.test(im), 'og:image is an https address on the Pages address and ends in .jpg');
var f = im ? path.join(root, im.slice(BASE.length)) : '', buf = null; try { buf = fs.readFileSync(f); } catch (e) { buf = null; }
chk(!!buf, 'the image file exists in the repo');
if (buf) {
  chk(buf[0] === 0xFF && buf[1] === 0xD8, 'the image is a JPEG');
  var w = 0, h = 0, i = 2; while (i < buf.length) { if (buf[i] !== 0xFF) { i++; continue; } var mk = buf[i + 1]; if (mk === 0xC0 || mk === 0xC2) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; } i += 2 + buf.readUInt16BE(i + 2); }
  chk(w === 1200 && h === 630, 'the image is exactly 1200x630 (found ' + w + 'x' + h + ')');
  chk(buf.length < 300 * 1024, 'the image is under 300 KB (found ' + Math.round(buf.length / 1024) + ' KB)');
}
chk(meta('property', 'og:image:width') === '1200' && meta('property', 'og:image:height') === '630', 'the declared image size is 1200x630');
var txt = [t, d, meta('property', 'og:image:alt'), meta('property', 'og:site_name')].join(' ');
chk(!/[0-9\u0660-\u0669]/.test(txt), 'the card text has no digits (no counts, no data)');
chk(!/متأخر|يتأخر|قديم|قرارك|محتاج تدخل|واقف/.test(txt), 'the card text carries no state words');
chk(!/engineer|jessica|جيسيكا|المهندس/i.test(head), 'the head has no link to Engineer or Jessica');
if (bad.length) { console.error('FAIL ' + bad.length + ' of ' + n + ':\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('meta ok: ' + n + ' of ' + n + ' checks');
