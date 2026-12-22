// The PDF compressor, signing, PDF to pictures and the invoice maker.
import { h, field, select, range, button, row, out, save, saveText, base, problem, pick, canvas, blobOf, size, clean, openPdf, parsePages, IMG, PDF, bitmap } from './tools.js';
import { zip } from './zip.js';

/* ---------- reading pages ---------- */
let lib, worker;
async function view(file) {
  if (!lib) { const [a, b] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?worker')]); lib = a; worker = new lib.PDFWorker({ port: new b.default() }); }
  const at = new URL('pdf/', document.baseURI).href;
  try { return await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), worker, wasmUrl: at, standardFontDataUrl: `${at}fonts/`, cMapUrl: `${at}cmaps/`, cMapPacked: true, isEvalSupported: false }).promise; }
  catch (e) { throw new Error(e.name === 'PasswordException' ? `${file.name} is locked with a password.` : `${file.name} could not be opened.`); }
}
async function paint(page, width, max = 5000) { const one = page.getViewport({ scale: 1 }), scale = Math.min(width / one.width, max / one.height), vp = page.getViewport({ scale }), [c, x] = canvas(vp.width, vp.height); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await page.render({ canvas: c, canvasContext: x, viewport: vp }).promise; return [c, vp]; }

/* ---------- compress ---------- */
const LEVELS = { light: [2200, 0.82], middle: [1500, 0.7], strong: [1000, 0.55] };
async function unzip(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }
function unfilter(d, w, hh, n) { // PNG row filters
  const line = w * n, o = new Uint8Array(line * hh);
  for (let y = 0, s = 0; y < hh; y++) { const t = d[s++]; for (let i = 0; i < line; i++) { const p = y * line + i, a = i >= n ? o[p - n] : 0, b = y ? o[p - line] : 0, c = i >= n && y ? o[p - line - n] : 0; let v = d[s++]; if (t === 1) v += a; else if (t === 2) v += b; else if (t === 3) v += (a + b) >> 1; else if (t === 4) { const q = a + b - c, x = Math.abs(q - a), z = Math.abs(q - b), m = Math.abs(q - c); v += x <= z && x <= m ? a : z <= m ? b : c; } o[p] = v; } }
  return o;
}
export async function squeeze(file, level, tell = () => {}) {
  const L = await import('pdf-lib'), { PDFName: N, PDFNumber, PDFArray, PDFRawStream, PDFDict } = L, doc = await openPdf(L.PDFDocument, file), ctx = doc.context, [edge, q] = LEVELS[level], n = (s) => N.of(s);
  const all = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream); let done = 0, changed = 0;
  const parts = (cs) => { cs = ctx.lookup(cs); if (cs === n('DeviceRGB')) return 3; if (cs === n('DeviceGray')) return 1; if (cs instanceof PDFArray && cs.lookup(0) === n('ICCBased')) { const k = cs.lookup(1)?.dict?.lookup(n('N')); return k instanceof PDFNumber ? k.asNumber() : 0; } return 0; };
  for (const [ref, o] of all) {
    tell(++done / all.length); const d = o.dict, get = (k) => d.lookup(n(k)); let filter = get('Filter'); if (filter instanceof PDFArray) filter = filter.size() === 1 ? filter.lookup(0) : filter.size() ? 'many' : undefined;
    try {
      if (get('Subtype') !== n('Image')) { if (!filter && o.contents.length > 200 && get('Type') !== n('Metadata')) { const z = new Uint8Array(await new Response(new Blob([o.contents]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); if (z.length < o.contents.length) { const nd = d.clone(ctx); nd.set(n('Filter'), n('FlateDecode')); nd.delete(n('DecodeParms')); ctx.assign(ref, PDFRawStream.of(nd, z)); } } continue; }
      const w = get('Width')?.asNumber(), hh = get('Height')?.asNumber(), k = parts(d.get(n('ColorSpace'))); if (!w || !hh || w * hh < 10000 || ![1, 3].includes(k) || get('BitsPerComponent')?.asNumber() !== 8 || get('Decode') || get('Mask')) continue;
      let pic;
      if (filter === n('DCTDecode')) pic = await createImageBitmap(new Blob([o.contents], { type: 'image/jpeg' }), { imageOrientation: 'none' });
      else if (filter === n('FlateDecode')) {
        let p = get('DecodeParms'); if (p instanceof PDFArray) p = p.lookup(0); const pr = p instanceof PDFDict ? p.lookup(n('Predictor'))?.asNumber() ?? 1 : 1; let raw = await unzip(o.contents);
        if (pr >= 10) { if ((p.lookup(n('Colors'))?.asNumber() ?? 1) !== k || (p.lookup(n('Columns'))?.asNumber() ?? 1) !== w) continue; raw = unfilter(raw, w, hh, k); } else if (pr !== 1) continue; if (raw.length < w * hh * k) continue;
        const px = new Uint8ClampedArray(w * hh * 4); for (let i = 0; i < w * hh; i++) { px[i * 4] = raw[i * k]; px[i * 4 + 1] = raw[i * k + (k > 1 ? 1 : 0)]; px[i * 4 + 2] = raw[i * k + (k > 1 ? 2 : 0)]; px[i * 4 + 3] = 255; } pic = await createImageBitmap(new ImageData(px, w, hh));
      } else continue;
      const s = Math.min(1, edge / Math.max(w, hh)), [c, x] = canvas(w * s, hh * s); x.drawImage(pic, 0, 0, c.width, c.height); pic.close(); const j = new Uint8Array(await (await blobOf(c, 'image/jpeg', q)).arrayBuffer()); if (j.length > o.contents.length * 0.92) continue;
      const nd = d.clone(ctx); nd.set(n('Width'), PDFNumber.of(c.width)); nd.set(n('Height'), PDFNumber.of(c.height)); nd.set(n('ColorSpace'), n('DeviceRGB')); nd.set(n('Filter'), n('DCTDecode')); nd.delete(n('DecodeParms')); ctx.assign(ref, PDFRawStream.of(nd, j)); changed++;
    } catch { /* leave this picture as it was */ }
  }
  return { bytes: await doc.save({ useObjectStreams: true }), changed };
}
async function flatten(file, tell) { const { PDFDocument } = await import('pdf-lib'), src = await view(file), doc = await PDFDocument.create(); for (let i = 1; i <= src.numPages; i++) { const p = await src.getPage(i), v = p.getViewport({ scale: 1 }), [c] = await paint(p, v.width * 1.7), j = await doc.embedJpg(await (await blobOf(c, 'image/jpeg', 0.6)).arrayBuffer()); doc.addPage([v.width, v.height]).drawImage(j, { x: 0, y: 0, width: v.width, height: v.height }); tell(i / src.numPages); } src.loadingTask.destroy(); return { bytes: await doc.save(), changed: 1 }; }
export function compress(el, files) {
  let all = [], job = 0; const o = out(), how = select([['middle', 'Balanced (good for email)'], ['light', 'Light (best for print)'], ['strong', 'Strong (small, pictures get softer)'], ['flat', 'Smallest for scans (pages become pictures)']], () => run()), note = h('p', { className: 'dim' });
  const run = async () => {
    const me = ++job; note.textContent = how.value === 'flat' ? 'Every page becomes a picture, so you can no longer select or search the words.' : 'Only the pictures inside are squeezed. Words stay sharp, and you can still select them.'; o.replaceChildren(); const made = [];
    for (const f of all) {
      const bar = h('progress', { max: 1, value: 0 }), line = h('div', { className: 'line' }, h('span', {}, f.name), bar); o.append(line);
      try { const { bytes } = await (how.value === 'flat' ? flatten(f, (v) => { bar.value = v; }) : squeeze(f, how.value, (v) => { bar.value = v; })); if (me !== job || !el.isConnected) return; const cut = Math.round((1 - bytes.length / f.size) * 100);
        if (cut < 2) { bar.replaceWith(h('span', {}, `${size(f.size)}. Already about as small as this setting can make it.`)); continue; }
        const b = new Blob([bytes], { type: 'application/pdf' }), name = `${base(f)}-small.pdf`; made.push({ name, data: bytes }); bar.replaceWith(h('span', {}, `${size(f.size)} → ${size(bytes.length)}`), h('span', { className: 'good' }, `${cut}% smaller`), button('Save', () => save(b, name), true));
      } catch (e) { if (me !== job) return; bar.replaceWith(h('span', { className: 'bad' }, e.message)); }
    }
    if (made.length > 1) o.append(row(button('Save all as a zip', () => save(zip(made), 'small-pdfs.zip'), true)));
  };
  pick(el, { accept: PDF, many: true, text: 'Choose PDFs' }, (f) => { all = f; run(); }, files); el.append(field('How small', how), note, o);
  note.textContent = 'Only the pictures inside are squeezed. Words stay sharp, and you can still select them.';
}

/* ---------- to pictures, or text ---------- */
export function pictures(el, files) {
  let doc, f, job = 0; const o = out(), which = h('input', { type: 'text', placeholder: '1-3, 5' }), wide = select([['1240', 'Normal (1240 wide)'], ['2480', 'Sharp, for print (2480 wide)'], ['800', 'Small (800 wide)']], () => {}), type = select([['image/jpeg', 'JPG'], ['image/png', 'PNG']], () => {});
  const need = () => { if (!doc) throw new Error('Choose a PDF first.'); return [...new Set(parsePages(which.value, doc.numPages))]; };
  const go = async () => { const me = ++job; try { const list = need(), bar = h('progress', { max: list.length, value: 0 }), grid = h('div', { className: 'pages' }), made = []; o.replaceChildren(bar, grid);
    for (const n of list) { const [c] = await paint(await doc.getPage(n), +wide.value, 8000), b = await blobOf(c, type.value, 0.9); if (me !== job || !el.isConnected) return; const name = `${base(f)}-${String(n).padStart(3, '0')}.${b.type === 'image/png' ? 'png' : 'jpg'}`; made.push({ name, data: new Uint8Array(await b.arrayBuffer()) }); bar.value++; grid.append(h('figure', {}, h('img', { src: URL.createObjectURL(b), alt: `Page ${n}`, onload: (e) => URL.revokeObjectURL(e.target.src) }), button(`Save page ${n}`, () => save(b, name)))); }
    bar.replaceWith(made.length > 1 ? row(button('Save all as a zip', () => save(zip(made), `${base(f)}-pages.zip`), true)) : ''); } catch (e) { problem(o, e); } };
  const text = async () => { try { const got = []; for (const n of need()) { const t = await (await doc.getPage(n)).getTextContent(); got.push(t.items.map((i) => i.str + (i.hasEOL ? '\n' : '')).join('')); } const all = got.join('\n\n').trim(); if (!all) throw new Error('There are no words to copy. This PDF is probably a scan.'); o.replaceChildren(field('The words', h('textarea', { rows: 14, value: all })), row(button('Save as text', () => saveText(all, `${base(f)}.txt`), true))); } catch (e) { problem(o, e); } };
  pick(el, { accept: PDF, text: 'Choose a PDF' }, async (x) => { doc?.loadingTask.destroy(); doc = null; doc = await view(x); f = x; which.value = `1-${doc.numPages}`; o.replaceChildren(h('p', {}, `${doc.numPages} pages.`)); }, files);
  el.append(h('div', { className: 'two' }, field('Pages', which), field('Save as', type)), field('Size', wide), row(button('Make pictures', go, true), button('Get the words', text)), o);
}

/* ---------- sign and fill ---------- */
function pad(done) { // draw a signature
  const [c, x] = canvas(1200, 400); c.className = 'pad'; c.setAttribute('aria-label', 'Draw your signature'); let on = false, used = false, last; const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1200, (e.clientY - r.top) / r.height * 400]; };
  x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#12206b'; c.onpointerdown = (e) => { on = used = true; last = at(e); c.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo(...last); x.lineTo(last[0] + 0.1, last[1]); x.stroke(); }; c.onpointermove = (e) => { if (!on) return; const p = at(e), m = [(p[0] + last[0]) / 2, (p[1] + last[1]) / 2]; x.quadraticCurveTo(...last, ...m); x.stroke(); last = p; }; c.onpointerup = c.onpointercancel = () => { on = false; };
  return h('div', { className: 'signpad' }, c, row(button('Use this signature', () => { if (used) done(trim(c)); }, true), button('Clear', () => { x.clearRect(0, 0, 1200, 400); used = false; })));
}
function trim(c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, r = 0, s = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { a = Math.min(a, x); r = Math.max(r, x); b = Math.min(b, y); s = Math.max(s, y); } const [n, x] = canvas(r - a + 1, s - b + 1); x.drawImage(c, -a, -b); return n; }
export function sign(el, files) {
  let doc, f, n = 1, items = [], live = null, job = 0; const sheet = h('div', { className: 'leaf' }), msg = out(), extra = h('div'), tools = h('div', { hidden: true }), count = h('span', { className: 'dim' }), sizer = range(1, 100, 30, () => { if (live) { live.s = +sizer.value; place(live); } }), sizeRow = field('Size', sizer), words = h('input', { type: 'text', oninput: () => { if (live?.text != null) { live.text = words.value; place(live); } } }), wordRow = field('Words', words);
  // Every item keeps its place as a share of the page, so it stays put at any size.
  const place = (i) => { const W = sheet.clientWidth, w = i.text != null ? null : W * (0.04 + i.s * 0.007); i.el.style.cssText = `left:${i.x * 100}%;top:${i.y * 100}%;${w ? `width:${w}px` : `font-size:${W * (0.008 + i.s * 0.0005)}px`}`; if (i.text != null) i.el.textContent = i.text || ' '; };
  const focus = (i) => { live = i; for (const k of items) k.el.classList.toggle('is-live', k === i); sizeRow.hidden = !i; wordRow.hidden = i?.text == null; gone.hidden = !i; if (i) { sizer.value = i.s; words.value = i.text ?? ''; } };
  const add = (o) => { const i = { n, x: 0.35, y: 0.4, s: 30, ...o }; i.el = o.pic ? h('button', { type: 'button', className: 'item', 'aria-label': 'Picture on the page. Arrow keys move it.' }, h('img', { src: o.pic.toDataURL(), alt: '', draggable: false })) : h('button', { type: 'button', className: 'item item--text' });
    let d = null; i.el.onpointerdown = (e) => { e.preventDefault(); focus(i); i.el.focus(); i.el.setPointerCapture(e.pointerId); d = { x: e.clientX, y: e.clientY, X: i.x, Y: i.y }; }; i.el.onpointermove = (e) => { if (!d) return; i.x = Math.min(0.98, Math.max(-0.02, d.X + (e.clientX - d.x) / sheet.clientWidth)); i.y = Math.min(0.98, Math.max(-0.02, d.Y + (e.clientY - d.y) / sheet.clientHeight)); place(i); }; i.el.onpointerup = i.el.onpointercancel = () => { d = null; };
    i.el.onfocus = () => focus(i); i.el.onkeydown = (e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); i.x += m[0] * 0.004; i.y += m[1] * 0.004; place(i); } else if (e.key === 'Delete' || e.key === 'Backspace') remove(); };
    items.push(i); sheet.append(i.el); place(i); focus(i); extra.replaceChildren(); if (i.text != null) { words.focus(); words.select(); } };
  const remove = () => { if (!live) return; live.el.remove(); items = items.filter((k) => k !== live); focus(null); };
  const gone = button('Remove it', remove), show = async (k) => { if (!doc || k < 1 || k > doc.numPages) return; const me = ++job; n = k; count.textContent = `Page ${n} of ${doc.numPages}`; const got = await paint(await doc.getPage(n), 1400); if (me !== job) return; got[0].className = ''; focus(null); sheet.replaceChildren(got[0], ...items.filter((i) => i.n === n).map((i) => i.el)); items.filter((i) => i.n === n).forEach(place); };
  const seen = new ResizeObserver(() => items.filter((i) => i.n === n).forEach(place)); seen.observe(sheet);
  async function finish() {
    try {
      if (!items.length) throw new Error('Add a signature or some words first.'); const L = await import('pdf-lib'), pdf = await openPdf(L.PDFDocument, f), font = await pdf.embedFont(L.StandardFonts.Helvetica);
      for (const i of items) {
        if (i.text != null && !i.text.trim()) continue; const page = pdf.getPage(i.n - 1), v = (await doc.getPage(i.n)).getViewport({ scale: 1 }), turn = L.degrees(v.rotation), pt = (x, y) => { const [X, Y] = v.convertToPdfPoint(x, y); return { x: X, y: Y }; }; let pic = i.pic;
        if (i.text != null) { const px = v.width * (0.008 + i.s * 0.0005); let plain = true; try { font.encodeText(i.text); } catch { plain = false; } if (plain) { page.drawText(i.text, { ...pt(i.x * v.width, i.y * v.height + px * 0.98), size: px, font, rotate: turn, color: L.rgb(0.05, 0.06, 0.1) }); continue; }
          const [c, x] = canvas(10, 10); x.font = '80px Manrope, sans-serif'; c.width = Math.ceil(x.measureText(i.text).width) + 8; c.height = 104; x.font = '80px Manrope, sans-serif'; x.fillStyle = '#0d0f1a'; x.fillText(i.text, 4, 80); pic = c; const w = c.width / 80 * px, hh = c.height / 80 * px; page.drawImage(await pdf.embedPng(await (await blobOf(pic, 'image/png')).arrayBuffer()), { ...pt(i.x * v.width, i.y * v.height + hh), width: w, height: hh, rotate: turn }); continue; }
        const w = v.width * (0.04 + i.s * 0.007), hh = w * pic.height / pic.width; page.drawImage(await pdf.embedPng(await (await blobOf(pic, 'image/png')).arrayBuffer()), { ...pt(i.x * v.width, i.y * v.height + hh), width: w, height: hh, rotate: turn });
      }
      save(new Blob([await pdf.save()], { type: 'application/pdf' }), `${base(f)}-signed.pdf`); msg.replaceChildren(h('p', { className: 'good' }, 'Saved.'));
    } catch (e) { problem(msg, e); }
  }
  const photo = h('input', { type: 'file', accept: IMG, hidden: true, onchange: async () => { const x = photo.files[0]; photo.value = ''; if (!x) return; try { const b = await bitmap(x), k = Math.min(1, 1200 / Math.max(b.width, b.height)), [c, t] = canvas(b.width * k, b.height * k); t.drawImage(b, 0, 0, c.width, c.height); add({ pic: c }); } catch (e) { problem(msg, e); } } });
  const tick = () => { const [c, x] = canvas(100, 100); x.strokeStyle = '#12206b'; x.lineWidth = 13; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(14, 54); x.lineTo(40, 80); x.lineTo(86, 20); x.stroke(); add({ pic: c, s: 1 }); };
  pick(el, { accept: PDF, text: 'Choose a PDF' }, async (x) => { doc?.loadingTask.destroy(); doc = null; doc = await view(x); f = x; items = []; tools.hidden = false; msg.replaceChildren(); await show(1); }, files);
  tools.append(row(button('Add signature', () => extra.replaceChildren(pad((c) => add({ pic: c }))), true), button('Add words', () => add({ text: 'Your words' })), button('Add today’s date', () => add({ text: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) })), button('Add a tick', tick), button('Add a picture', () => photo.click()), photo), extra, wordRow, sizeRow, row(gone), row(button('Page before', () => show(n - 1)), count, button('Next page', () => show(n + 1))), sheet, row(button('Save signed PDF', finish, true)), h('p', { className: 'dim' }, 'This puts a picture of your signature on the page. It is not a certified digital signature.')); el.append(tools, msg); focus(null);
}

/* ---------- invoice ---------- */
export const money = (v, code) => `${code ? `${code} ` : ''}${(Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function totals(lines, tax, off) { const sub = lines.reduce((s, l) => s + Math.round(l.n * l.price * 100) / 100, 0), cut = Math.round(sub * off) / 100, t = Math.round((sub - cut) * tax) / 100; return { sub, cut, tax: t, all: sub - cut + t }; }
export function invoice(el) {
  const t = (v = '', p = '') => h('input', { type: 'text', value: v, placeholder: p, oninput: later }), a = (p) => h('textarea', { rows: 4, placeholder: p, oninput: later }), num = (v) => h('input', { type: 'number', min: 0, step: 'any', value: v, oninput: later }), day = (n) => new Date(Date.now() + n * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), date = (n) => h('input', { type: 'date', value: day(n), oninput: later });
  const kind = select(['Invoice', 'Quote', 'Receipt'], () => later()), no = t('001'), from = a('Your name\nYour address\nYour email'), to = a('Client name\nClient address'), made = date(0), due = date(14), code = t('USD'), tax = num(0), off = num(0), note = a('How to pay you, or a thank you'), list = h('div', { className: 'lines' }), o = out(); let lines = [], timer, job = 0, blob;
  const add = (what = '', n = 1, price = '') => { const l = { what: t(what, 'What you did'), n: num(n), price: num(price) }; l.el = h('div', { className: 'item3' }, field('Item', l.what), field('How many', l.n), field('Price each', l.price), button('Remove', () => { lines = lines.filter((k) => k !== l); l.el.remove(); later(); })); lines.push(l); list.append(l.el); };
  function later() { clearTimeout(timer); timer = setTimeout(run, 350); }
  async function build() {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib'), d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.Helvetica), B = await d.embedFont(StandardFonts.HelveticaBold), ink = rgb(0.09, 0.11, 0.1), dim = rgb(0.42, 0.46, 0.42), W = 595, M = 48; let p = d.addPage([W, 842]), y = 842 - M;
    const put = (s, x, Y, size = 10, f = R, c = ink, right) => { s = String(s); try { p.drawText(s, { x: right ? x - f.widthOfTextAtSize(s, size) : x, y: Y, size, font: f, color: c }); } catch { throw new Error(`This PDF font cannot write some of the letters in “${s.slice(0, 30)}”.`); } };
    const wrap = (s, w, size, f = R) => s.split('\n').flatMap((q) => { const r = ['']; for (const k of q.split(' ')) { const n = r.at(-1) ? `${r.at(-1)} ${k}` : k; try { if (f.widthOfTextAtSize(n, size) > w && r.at(-1)) r.push(k); else r[r.length - 1] = n; } catch { throw new Error(`This PDF font cannot write some of the letters in “${s.slice(0, 30)}”.`); } } return r; });
    put(kind.value, M, y - 24, 30, B); put(`No. ${no.value}`, W - M, y - 10, 11, B, ink, true); put(made.value, W - M, y - 26, 10, R, dim, true); if (kind.value === 'Invoice') put(`Pay by ${due.value}`, W - M, y - 40, 10, R, dim, true); y -= 82;
    put('From', M, y, 9, R, dim); put('To', W / 2, y, 9, R, dim); const l1 = wrap(from.value, 230, 10.5), l2 = wrap(to.value, 230, 10.5); l1.forEach((s, i) => put(s, M, y - 17 - i * 14, 10.5, i ? R : B)); l2.forEach((s, i) => put(s, W / 2, y - 17 - i * 14, 10.5, i ? R : B)); y -= 48 + Math.max(l1.length, l2.length) * 14;
    const head = () => { put('Item', M, y, 9, R, dim); put('How many', 370, y, 9, R, dim, true); put('Price', 455, y, 9, R, dim, true); put('Total', W - M, y, 9, R, dim, true); p.drawLine({ start: { x: M, y: y - 8 }, end: { x: W - M, y: y - 8 }, thickness: 0.8, color: dim }); y -= 26; }, room = (n) => { if (y - n < 60) { p = d.addPage([W, 842]); y = 842 - M; return true; } };
    head(); const got = lines.map((l) => ({ what: l.what.value, n: +l.n.value || 0, price: +l.price.value || 0 })).filter((l) => l.what || l.price);
    for (const l of got) { const s = wrap(l.what, 245, 10.5); if (room(s.length * 14)) head(); s.forEach((q, i) => put(q, M, y - i * 14, 10.5)); put(l.n, 370, y, 10.5, R, ink, true); put(money(l.price), 455, y, 10.5, R, ink, true); put(money(l.n * l.price), W - M, y, 10.5, R, ink, true); y -= s.length * 14 + 9; }
    room(110); p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: dim }); y -= 22; const s = totals(got, +tax.value || 0, +off.value || 0), sum = (k, v) => { put(k, 370, y, 10, R, dim, true); put(v, W - M, y, 10.5, R, ink, true); y -= 17; };
    if (s.cut || s.tax) sum('Before', money(s.sub)); if (s.cut) sum(`Discount ${off.value}%`, `-${money(s.cut)}`); if (s.tax) sum(`Tax ${tax.value}%`, money(s.tax)); y -= 6; put(kind.value === 'Receipt' ? 'Paid' : 'Total', 370, y, 13, B, ink, true); put(money(s.all, code.value.trim()), W - M, y, 13, B, ink, true); y -= 44;
    if (note.value.trim()) for (const q of wrap(note.value, W - M * 2, 10)) { room(14); put(q, M, y, 10, R, dim); y -= 14; }
    return new Blob([await d.save()], { type: 'application/pdf' });
  }
  async function run() { const me = ++job; try { const b = await build(), src = await view(new File([b], 'invoice.pdf')); const [c] = await paint(await src.getPage(1), 1100); src.loadingTask.destroy(); if (me !== job) return; blob = b; c.className = 'shot paper'; o.replaceChildren(c); } catch (e) { if (me === job) { blob = null; problem(o, e); } } }
  add('Design work', 1, 250); el.append(h('div', { className: 'two' }, field('Kind', kind), field('Number', no)), h('div', { className: 'two' }, field('From', from), field('To', to)), h('div', { className: 'two' }, field('Date', made), field('Pay by', due)), list, row(button('Add a line', () => { add(); later(); })), h('div', { className: 'three' }, field('Currency', code), field('Discount %', off), field('Tax %', tax)), field('Note', note), row(button('Save PDF', async () => { clearTimeout(timer); await run(); if (blob) save(blob, `${kind.value.toLowerCase()}-${clean(no.value) || '1'}.pdf`); }, true)), o); run();
}
