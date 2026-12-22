// Free tools. Everything runs in the visitor's browser: no file is ever uploaded.
// The pure functions at the top are checked by tools.test.mjs.
import { badge } from './icons.js';

/* ---------- pure parts ---------- */
export const words = (s) => (s.trim().match(/\S+/g) || []).length;
export const clock = (sec) => { const s = Math.round(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const size = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(2)} MB`);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const ratio = (w, h) => { const g = gcd(w, h); return `${w / g}:${h / g}`; };

const toMs = (t) => { const m = t.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})/); return m ? ((+(m[1] || 0) * 60 + +m[2]) * 60 + +m[3]) * 1000 + +m[4] : NaN; };
const fromMs = (ms) => { const v = Math.max(0, Math.round(ms)), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(v / 3600000))}:${p(Math.floor(v / 60000) % 60)}:${p(Math.floor(v / 1000) % 60)},${p(v % 1000, 3)}`; };
export function parseCaptions(text) {
  return text.replace(/\r/g, '').split(/\n{2,}/).map((b) => {
    const lines = b.split('\n'), i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) return null;
    const [from, to] = lines[i].split('-->').map(toMs);
    return Number.isFinite(from) && Number.isFinite(to) ? { from, to, text: lines.slice(i + 1).join('\n').trim() } : null;
  }).filter(Boolean);
}
export const toSrt = (cues, shift = 0) => cues.map((c, i) => `${i + 1}\n${fromMs(c.from + shift)} --> ${fromMs(c.to + shift)}\n${c.text}\n`).join('\n');
export const captionsToText = (cues) => cues.map((c) => c.text.replace(/<[^>]+>/g, '').replace(/\n/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();

export function parseCsv(text) {
  const rows = [[]]; let cell = '', q = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}
export const csvToJson = (t) => { const [head = [], ...rest] = parseCsv(t); return rest.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? '']))); };

export function checkChapters(text) {
  const out = [], list = text.split('\n').map((l) => l.trim().match(/^((?:\d+:)?\d{1,2}:\d{2})\s*[-–:]?\s*(.*)$/)).filter(Boolean).map((m) => ({ t: m[1].split(':').reduce((a, n) => a * 60 + +n, 0), name: m[2] }));
  if (list.length < 3) out.push('You need at least three chapters.');
  if (list.length && list[0].t !== 0) out.push('The first chapter must start at 0:00.');
  list.forEach((c, i) => {
    if (!c.name) out.push(`Chapter ${i + 1} has no name.`);
    if (i && c.t <= list[i - 1].t) out.push(`Chapter ${i + 1} starts before the one above it.`);
    else if (i && c.t - list[i - 1].t < 10) out.push(`Chapter ${i} is shorter than 10 seconds.`);
  });
  return { list, problems: out };
}

export function pageList(text, max) {
  const out = [];
  for (const part of text.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw new Error(`I can't read "${part}". Write pages like 1-3, 5.`);
    const a = +m[1], b = +(m[2] || m[1]);
    if (a < 1 || b < 1 || a > max || b > max) throw new Error(`This file has ${max} pages.`);
    for (let p = a; a <= b ? p <= b : p >= b; p += a <= b ? 1 : -1) out.push(p - 1);
  }
  if (!out.length) throw new Error('Write which pages you want.');
  return out;
}

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = hexRgb(h).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

export function password(length, sets, random = (n) => { const lim = Math.floor(2 ** 32 / n) * n, u = new Uint32Array(1); do crypto.getRandomValues(u); while (u[0] >= lim); return u[0] % n; }) {
  const all = sets.join(''), out = sets.map((s) => s[random(s.length)]);
  while (out.length < length) out.push(all[random(all.length)]);
  for (let i = out.length - 1; i > 0; i--) { const j = random(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, length).join('');
}

const SMALL = new Set('a an and as at but by for if in nor of on or per so the to up via yet'.split(' '));
export const cases = {
  'Sentence case': (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, 'I'),
  'Title Case': (s) => { let i = 0; return s.toLowerCase().replace(/[\p{L}\p{N}'’]+/gu, (w) => (i++ && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))); },
  'UPPER CASE': (s) => s.toUpperCase(),
  'lower case': (s) => s.toLowerCase(),
  'file-name-case': (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''),
};

/* ---------- small page helpers ---------- */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list' && k !== 'form') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((k) => k != null));
  return e;
}
let uid = 0;
export const field = (label, input) => { input.id ||= `f${++uid}`; return h('div', { className: 'field' }, h('label', { htmlFor: input.id }, label), input); };
const area = (value = '', rows = 9, onChange) => h('textarea', { rows, value, spellcheck: false, oninput: onChange });
export const select = (opts, onchange, value) => { const s = h('select', { onchange }, opts.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v }, t); })); if (value) s.value = value; return s; };
export const range = (min, max, value, oninput, step = 1) => h('input', { type: 'range', min, max, step, value, oninput });
export const button = (text, onclick, solid) => h('button', { type: 'button', className: solid ? 'btn btn--solid' : 'btn', onclick }, text);
export const row = (...k) => h('div', { className: 'row' }, ...k);
export const out = () => h('div', { className: 'out', 'aria-live': 'polite' });
export const save = (blob, name) => { const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
export const saveText = (t, name) => save(new Blob([t], { type: 'text/plain' }), name);
const copy = (get) => button('Copy', async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(get()); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; } setTimeout(() => { b.textContent = 'Copy'; }, 1400); });
export const base = (f) => f.name.replace(/\.[^.]+$/, '');
export const facts = (o) => h('dl', { className: 'facts' }, Object.entries(o).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v)))));
export const problem = (el, e) => el.replaceChildren(h('p', { className: 'bad' }, e.message || String(e)));

// A drop zone. `files` lets the page hand over something dropped on the front page.
export function pick(el, { accept, many, text }, use, files) {
  const note = h('p', { className: 'bad' });
  const go = async (list) => {
    const ok = [...list].filter((f) => accept.split(',').some((a) => (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a)));
    note.textContent = '';
    if (!ok.length) { if (list.length) note.textContent = 'That kind of file does not work here.'; return; }
    try { await use(many ? ok : ok[0]); zone.classList.add('is-done'); zone.querySelector('strong').textContent = many && ok.length > 1 ? `${ok.length} files` : ok[0].name; zone.querySelector('span').textContent = 'Choose another'; } catch (e) { note.textContent = e.message || 'That file could not be opened.'; }
  };
  const input = h('input', { type: 'file', accept, multiple: !!many, onchange: () => { go(input.files); input.value = ''; } });
  const zone = h('label', { className: 'drop', ondragover: (e) => { e.preventDefault(); zone.classList.add('is-over'); }, ondragleave: () => zone.classList.remove('is-over'), ondrop: (e) => { e.preventDefault(); e.stopPropagation(); zone.classList.remove('is-over'); go(e.dataTransfer.files); } }, input, h('strong', {}, text || (many ? 'Choose files' : 'Choose a file')), h('span', {}, 'or drop here. It stays on your device.'));
  el.append(zone, note);
  if (files?.length) go(files);
}
export const bitmap = async (f) => { try { return await createImageBitmap(f); } catch { throw new Error('Your browser could not open that picture.'); } };
export const canvas = (w, hh) => { const c = h('canvas', { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(hh)) }); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
export const blobOf = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('That picture is too big for your browser.'))), type, q));
export const EXT = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
export const TYPES = [['image/webp', 'WebP (small)'], ['image/jpeg', 'JPG (opens anywhere)'], ['image/png', 'PNG (no loss)']];
const show = (c) => { c.className = 'shot'; return c; };
export const IMG = 'image/*', VID = 'video/*', PDF = 'application/pdf,.pdf';

export const clean = (t) => cases['file-name-case'](t);
export const parsePages = (t, max) => pageList(t, max).map((p) => p + 1);

/* ---------- the tools ---------- */
const T = (cat, id, name, what, accepts, build) => ({ cat, id, name, what, accepts, build });
// Bigger tools live in their own files, and load only when somebody opens one.
const FILES = { picture: () => import('./picture.js'), pdf: () => import('./pdf.js'), video: () => import('./video.js') };
const big = (file, name) => async (el, files) => {
  const wait = h('p', { className: 'dim' }, 'Opening…'); el.append(wait);
  try { const m = await FILES[file](); wait.remove(); if (el.isConnected) m[name](el, files); } catch { wait.className = 'bad'; wait.textContent = 'This tool could not load. Check your connection, then open it again.'; }
};
export const STARS = ['photo-editor', 'mark-remover', 'pdf-compress', 'video-compress', 'pdf-sign', 'gif-maker', 'screenshot', 'invoice'];

export const TOOLS = [
  T('Video', 'video-compress', 'Video compressor', 'Make a video smaller, or fit it under a size. Trim it, crop it and mute it too.', VID, big('video', 'shrink')),
  T('Video', 'gif-maker', 'Video to GIF', 'Turn part of a video into a GIF.', VID, big('video', 'gif')),
  T('Video', 'get-sound', 'Get the sound', 'Save the sound of a video, or cut a sound file.', 'video/*,audio/*', big('video', 'audio')),
  T('Video', 'script-timer', 'Script timer', 'See how long a script takes to say.', 'text', (el) => {
    const o = out(), run = () => { const n = words(t.value); o.replaceChildren(facts({ Words: n, 'Slow (130 a minute)': clock(n / 130 * 60), 'Normal (155)': clock(n / 155 * 60), 'Fast (180)': clock(n / 180 * 60) })); }, t = area('', 10, run);
    el.append(field('Your script', t), o); run();
  }),
  T('Video', 'frame-grabber', 'Frame grabber', 'Save any frame of a video as a picture.', VID, (el, files) => {
    const box = h('div');
    pick(el, { accept: VID, text: 'Choose a video' }, (f) => {
      const v = h('video', { src: URL.createObjectURL(f), controls: true, muted: true, playsInline: true, className: 'shot' }), msg = out();
      v.onerror = () => problem(msg, 'Your browser cannot play this video.');
      v.onloadedmetadata = () => msg.replaceChildren(facts({ Size: `${v.videoWidth} × ${v.videoHeight}`, Length: clock(v.duration), File: size(f.size) }));
      box.replaceChildren(v, row(button('Back a frame', () => { v.pause(); v.currentTime = Math.max(0, v.currentTime - 1 / 30); }), button('Next frame', () => { v.pause(); v.currentTime += 1 / 30; }), button('Save this frame', async () => {
        try { if (v.readyState < 2) throw new Error('The video is still loading. Try again in a moment.'); const [c, x] = canvas(v.videoWidth, v.videoHeight); x.drawImage(v, 0, 0); save(await blobOf(c, 'image/png'), `${base(f)}-${v.currentTime.toFixed(2)}s.png`); } catch (e) { problem(msg, e); }
      }, true)), msg);
    }, files); el.append(box);
  }),
  T('Video', 'captions', 'Caption fixer', 'Move captions in time, or turn them into plain text.', '.srt,.vtt', (el, files) => {
    const t = area('', 10, () => run()), sec = h('input', { type: 'number', step: '0.1', value: 0, oninput: () => run() }), o = out(), res = area('', 10); let cues = [];
    const run = () => { cues = parseCaptions(t.value); res.value = toSrt(cues, (+sec.value || 0) * 1000); o.replaceChildren(t.value.trim() ? h('p', { className: cues.length ? '' : 'bad' }, cues.length ? `${cues.length} captions, ${words(captionsToText(cues))} words.` : 'No captions found in that text.') : ''); };
    pick(el, { accept: '.srt,.vtt', text: 'Choose an SRT or VTT file' }, async (f) => { t.value = await f.text(); run(); }, files);
    el.append(field('Or paste captions', t), field('Move by this many seconds (minus is earlier)', sec), o, field('Fixed captions', res), row(button('Save SRT', () => saveText(res.value, 'captions.srt'), true), copy(() => res.value), button('Save as plain text', () => saveText(captionsToText(cues), 'captions.txt'))));
  }),
  T('Video', 'safe-zones', 'Safe zones', 'Check that nothing hides behind the buttons on a vertical video.', IMG, (el, files) => {
    const box = h('div');
    pick(el, { accept: IMG, text: 'Choose a 9:16 picture' }, async (f) => {
      const b = await bitmap(f), [c, x] = canvas(540, 960), k = Math.max(540 / b.width, 960 / b.height);
      x.drawImage(b, (540 - b.width * k) / 2, (960 - b.height * k) / 2, b.width * k, b.height * k);
      x.fillStyle = 'rgb(226 60 50 / .5)'; x.fillRect(0, 0, 540, 110); x.fillRect(0, 700, 540, 260); x.fillRect(440, 380, 100, 320);
      box.replaceChildren(show(c), h('p', {}, 'Red is where app buttons, titles and captions usually sit. It is a rough guide: each app moves them now and then.'));
    }, files); el.append(box);
  }),
  T('Video', 'chapters', 'Chapter checker', 'Check YouTube chapters before you paste them.', 'text', (el) => {
    const o = out(), run = () => { const { list, problems } = checkChapters(t.value); o.replaceChildren(problems.length ? h('ul', { className: 'bad' }, problems.map((p) => h('li', {}, p))) : h('p', { className: 'good' }, `${list.length} chapters, all good.`)); }, t = area('0:00 Start\n0:45 The idea\n2:10 The build', 9, run);
    el.append(field('One chapter per line', t), o, row(copy(() => t.value))); run();
  }),

  T('Pictures', 'photo-editor', 'Photo editor', 'Light, colour, crop, words, arrows and a remover, with undo.', IMG, big('picture', 'editor')),
  T('Pictures', 'mark-remover', 'Mark remover', 'Brush out a date stamp, a stray object or your own old watermark.', IMG, big('picture', 'eraser')),
  T('Pictures', 'screenshot', 'Screenshot frame', 'Put a screenshot on a clean background, ready to share.', IMG, big('picture', 'frame')),
  T('Pictures', 'shrink', 'Shrink and convert', 'Smaller files, in WebP, JPG or PNG. Hidden data such as location is dropped.', IMG, (el, files) => {
    let all = [], job = 0; const o = out(), q = range(30, 100, 80, () => run()), type = select(TYPES, () => run());
    const run = async () => {
      const me = ++job; o.replaceChildren();
      for (const f of all) {
        try {
          const b = await bitmap(f), [c, x] = canvas(b.width, b.height); if (type.value === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(b, 0, 0);
          const r = await blobOf(c, type.value, q.value / 100); if (me !== job) return;
          const name = `${base(f)}.${EXT[r.type] || 'png'}`; o.append(h('div', { className: 'line' }, h('span', {}, name), h('span', {}, `${size(f.size)} → ${size(r.size)}`), button('Save', () => save(r, name), true)));
        } catch (e) { if (me !== job) return; o.append(h('p', { className: 'bad' }, `${f.name}: ${e.message}`)); }
      }
    };
    pick(el, { accept: IMG, many: true, text: 'Choose pictures' }, (f) => { all = f; return run(); }, files);
    el.append(field('Save as', type), field('Quality (PNG ignores this)', q), o);
  }),
  T('Pictures', 'resize', 'Resize', 'Set an exact width and height.', IMG, (el, files) => {
    let b, f; const o = out(), w = h('input', { type: 'number', min: 1, max: 12000, oninput: () => { if (b) { hh.value = Math.round(w.value * b.height / b.width); run(); } } }), hh = h('input', { type: 'number', min: 1, max: 12000, oninput: () => { if (b) { w.value = Math.round(hh.value * b.width / b.height); run(); } } }), type = select(TYPES, () => run());
    const make = () => { const [c, x] = canvas(+w.value, +hh.value); if (type.value === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(b, 0, 0, c.width, c.height); return c; };
    const run = () => { if (!b || !(w.value > 0) || !(hh.value > 0) || w.value > 12000 || hh.value > 12000) return; o.replaceChildren(show(make())); };
    pick(el, { accept: IMG, text: 'Choose a picture' }, async (x) => { b = await bitmap(x); f = x; w.value = b.width; hh.value = b.height; run(); }, files);
    el.append(h('div', { className: 'two' }, field('Width', w), field('Height', hh)), field('Save as', type), row(button('Save', async () => { if (!b) return; try { const r = await blobOf(make(), type.value, 0.9); save(r, `${base(f)}-${w.value}x${hh.value}.${EXT[r.type]}`); } catch (e) { problem(o, e); } }, true)), o);
  }),
  T('Pictures', 'crop', 'Crop to shape', 'Cut a picture to 16:9, 9:16, square and more.', IMG, (el, files) => {
    let b, f; const o = out(), shape = select(['16:9', '9:16', '1:1', '4:5', '4:3', '3:2', '21:9'], () => run()), px = range(0, 100, 50, () => run()), py = range(0, 100, 50, () => run()), zoom = range(100, 400, 100, () => run()); let c;
    const run = () => { if (!b) return; const [rw, rh] = shape.value.split(':').map(Number); let w = Math.min(b.width, b.height * rw / rh), hh = w * rh / rw; w /= zoom.value / 100; hh /= zoom.value / 100; let x; [c, x] = canvas(w, hh); x.drawImage(b, (b.width - w) * px.value / 100, (b.height - hh) * py.value / 100, w, hh, 0, 0, c.width, c.height); o.replaceChildren(show(c), h('p', {}, `${c.width} × ${c.height}`)); };
    pick(el, { accept: IMG, text: 'Choose a picture' }, async (x) => { b = await bitmap(x); f = x; run(); }, files);
    el.append(field('Shape', shape), field('Zoom', zoom), field('Left to right', px), field('Top to bottom', py), row(button('Save', async () => { if (c) save(await blobOf(c, 'image/png'), `${base(f)}-${shape.value.replace(':', 'x')}.png`); }, true)), o);
  }),
  T('Pictures', 'thumbnail', 'Thumbnail check', 'See a thumbnail at the small sizes people really see.', IMG, (el, files) => {
    const box = h('div');
    pick(el, { accept: IMG, text: 'Choose a thumbnail' }, (f) => { const url = URL.createObjectURL(f); box.replaceChildren(h('div', { className: 'sizes' }, [[360, 'Phone home page'], [168, 'Beside a video'], [120, 'Small list']].map(([w, t]) => h('figure', {}, h('img', { src: url, alt: '', style: `width:${w}px` }), h('figcaption', {}, `${t}, ${w} wide`)))), h('p', {}, 'If you cannot read the words in the smallest one, use fewer and bigger words.')); }, files); el.append(box);
  }),
  T('Pictures', 'palette', 'Palette', 'Pull the main colours out of a picture.', IMG, (el, files) => {
    const o = out();
    pick(el, { accept: IMG, text: 'Choose a picture' }, async (f) => {
      const b = await bitmap(f), k = Math.min(1, 120 / Math.max(b.width, b.height)), [c, x] = canvas(b.width * k, b.height * k); x.drawImage(b, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data, bins = new Map();
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const key = (d[i] >> 4 << 8) | (d[i + 1] >> 4 << 4) | d[i + 2] >> 4, e = bins.get(key) || [0, 0, 0, 0]; e[0] += d[i]; e[1] += d[i + 1]; e[2] += d[i + 2]; e[3]++; bins.set(key, e); }
      const got = [];
      for (const [r, g, bl, n] of [...bins.values()].sort((m, q) => q[3] - m[3])) { const p = [r / n, g / n, bl / n]; if (got.every((q) => Math.hypot(...q.map((v, i) => v - p[i])) > 48)) got.push(p); if (got.length === 8) break; }
      const hex = got.map((p) => `#${p.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`);
      o.replaceChildren(h('div', { className: 'chips' }, hex.map((s) => h('button', { type: 'button', title: `Copy ${s}`, onclick: () => navigator.clipboard?.writeText(s) }, h('i', { style: `background:${s}` }), s))), row(copy(() => hex.join('\n'))));
    }, files); el.append(o);
  }),
  T('Pictures', 'contact-sheet', 'Contact sheet', 'Put many pictures on one page.', IMG, (el, files) => {
    let all = [], job = 0, c; const o = out(), cols = range(2, 8, 4, () => run());
    const run = async () => { if (!all.length) return; const me = ++job, n = +cols.value, cell = Math.floor(2000 / n), gap = 10, bs = await Promise.all(all.map(bitmap)); if (me !== job) return; const r0 = bs[0].height / bs[0].width, ch = Math.round(cell * r0), rows = Math.ceil(bs.length / n); let x; [c, x] = canvas(n * cell + (n + 1) * gap, rows * ch + (rows + 1) * gap); x.fillStyle = '#111412'; x.fillRect(0, 0, c.width, c.height); bs.forEach((b, i) => { const X = gap + (i % n) * (cell + gap), Y = gap + Math.floor(i / n) * (ch + gap), k = Math.max(cell / b.width, ch / b.height), sw = cell / k, sh = ch / k; x.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, X, Y, cell, ch); }); o.replaceChildren(show(c)); };
    pick(el, { accept: IMG, many: true, text: 'Choose pictures' }, (f) => { all = f; return run(); }, files);
    el.append(field('Pictures across', cols), row(button('Save', async () => { if (c) save(await blobOf(c, 'image/jpeg', 0.92), 'contact-sheet.jpg'); }, true)), o);
  }),
  T('Pictures', 'watermark', 'Watermark', 'Add your name to a picture.', IMG, (el, files) => {
    let b, f, c; const o = out(), t = h('input', { type: 'text', value: '@yourname', oninput: () => run() }), s = range(2, 15, 5, () => run()), a = range(10, 100, 60, () => run()), where = select(['Bottom right', 'Bottom left', 'Middle'], () => run());
    const run = () => { if (!b) return; let x; [c, x] = canvas(b.width, b.height); x.drawImage(b, 0, 0); const px = b.width * s.value / 100, m = px; x.font = `600 ${px}px Inter, sans-serif`; x.globalAlpha = a.value / 100; x.fillStyle = '#fff'; x.shadowColor = 'rgb(0 0 0 / .6)'; x.shadowBlur = px / 4; const mid = where.value === 'Middle'; x.textAlign = mid ? 'center' : where.value.endsWith('left') ? 'left' : 'right'; x.fillText(t.value, mid ? b.width / 2 : where.value.endsWith('left') ? m : b.width - m, mid ? b.height / 2 : b.height - m); o.replaceChildren(show(c)); };
    pick(el, { accept: IMG, text: 'Choose a picture' }, async (x) => { b = await bitmap(x); f = x; run(); }, files);
    el.append(field('Words', t), field('Size', s), field('Strength', a), field('Place', where), row(button('Save', async () => { if (c) save(await blobOf(c, 'image/png'), `${base(f)}-marked.png`); }, true)), o);
  }),

  T('PDF', 'pdf-compress', 'PDF compressor', 'Smaller files. The words stay sharp, and you can still select them.', PDF, big('pdf', 'compress')),
  T('PDF', 'pdf-sign', 'Sign and fill a PDF', 'Add your signature, words, dates, ticks and pictures.', PDF, big('pdf', 'sign')),
  T('PDF', 'pdf-to-pictures', 'PDF to pictures or text', 'Save pages as pictures, or copy out the words.', PDF, big('pdf', 'pictures')),
  T('PDF', 'pdf-merge', 'Join PDFs', 'Put several PDFs into one, in the order you choose.', PDF, (el, files) => {
    let all = []; const o = out(), msg = out();
    const draw = () => o.replaceChildren(...all.map((f, i) => h('div', { className: 'line' }, h('span', {}, f.name), h('span', {}, size(f.size)), button('Up', () => { if (i) { [all[i - 1], all[i]] = [all[i], all[i - 1]]; draw(); } }), button('Remove', () => { all.splice(i, 1); draw(); }))));
    pick(el, { accept: PDF, many: true, text: 'Choose PDFs' }, (f) => { all.push(...f); draw(); }, files);
    el.append(o, row(button('Join and save', async () => { try { if (all.length < 2) throw new Error('Choose at least two PDFs.'); const { PDFDocument } = await import('pdf-lib'), d = await PDFDocument.create(); for (const f of all) { const s = await openPdf(PDFDocument, f); (await d.copyPages(s, s.getPageIndices())).forEach((p) => d.addPage(p)); } save(new Blob([await d.save()], { type: 'application/pdf' }), 'joined.pdf'); msg.replaceChildren(h('p', { className: 'good' }, `Saved ${d.getPageCount()} pages.`)); } catch (e) { problem(msg, e); } }, true)), msg);
  }),
  T('PDF', 'pdf-pages', 'Pick PDF pages', 'Keep, drop, reorder or turn pages.', PDF, (el, files) => {
    let f, n = 0; const o = out(), t = h('input', { type: 'text', placeholder: '1-3, 5' }), turn = select([['0', 'No turn'], ['90', 'Right'], ['180', 'Upside down'], ['270', 'Left']]);
    pick(el, { accept: PDF, text: 'Choose a PDF' }, async (x) => { const { PDFDocument } = await import('pdf-lib'); n = (await openPdf(PDFDocument, x)).getPageCount(); f = x; t.value = `1-${n}`; o.replaceChildren(h('p', {}, `${x.name}, ${n} pages.`)); }, files);
    el.append(field('Pages to keep, in order', t), field('Turn them', turn), row(button('Save new PDF', async () => { try { if (!f) throw new Error('Choose a PDF first.'); const { PDFDocument, degrees } = await import('pdf-lib'), s = await openPdf(PDFDocument, f), d = await PDFDocument.create(); (await d.copyPages(s, pageList(t.value, n))).forEach((p) => { p.setRotation(degrees((p.getRotation().angle + +turn.value) % 360)); d.addPage(p); }); save(new Blob([await d.save()], { type: 'application/pdf' }), `${base(f)}-pages.pdf`); o.replaceChildren(h('p', { className: 'good' }, `Saved ${d.getPageCount()} pages.`)); } catch (e) { problem(o, e); } }, true)), o);
  }),
  T('PDF', 'pictures-to-pdf', 'Pictures to PDF', 'One page per picture.', IMG, (el, files) => {
    let all = []; const o = out();
    pick(el, { accept: IMG, many: true, text: 'Choose pictures' }, (f) => { all = f; o.replaceChildren(h('p', {}, `${f.length} ${f.length === 1 ? 'picture' : 'pictures'} ready.`)); }, files);
    el.append(row(button('Make the PDF', async () => { try { if (!all.length) throw new Error('Choose pictures first.'); const { PDFDocument } = await import('pdf-lib'), d = await PDFDocument.create(); for (const f of all) { const b = await bitmap(f), [c, x] = canvas(b.width, b.height); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0); const im = await d.embedJpg(await (await blobOf(c, 'image/jpeg', 0.92)).arrayBuffer()), k = 595 / b.width; d.addPage([595, b.height * k]).drawImage(im, { x: 0, y: 0, width: 595, height: b.height * k }); } save(new Blob([await d.save()], { type: 'application/pdf' }), 'pictures.pdf'); o.replaceChildren(h('p', { className: 'good' }, `Saved ${all.length} pages.`)); } catch (e) { problem(o, e); } }, true)), o);
  }),

  T('Text', 'word-counter', 'Word counter', 'Words, characters, sentences and reading time.', 'text', (el) => {
    const o = out(), run = () => { const s = t.value, n = words(s); o.replaceChildren(facts({ Words: n, Characters: [...s].length, 'Without spaces': [...s.replace(/\s/g, '')].length, Sentences: (s.match(/[^.!?\s][^.!?]*(?:[.!?]+|$)/g) || []).length, 'Reading time': clock(n / 230 * 60) })); }, t = area('', 11, run);
    el.append(field('Your text', t), o); run();
  }),
  T('Text', 'change-case', 'Change case', 'Sentence, title, upper, lower or file name.', 'text', (el) => {
    const t = area('', 8), r = area('', 8); el.append(field('Your text', t), row(Object.entries(cases).map(([n, fn]) => button(n, () => { r.value = fn(t.value); }))), field('Result', r), row(copy(() => r.value)));
  }),
  T('Text', 'clean-lines', 'Clean a list', 'Remove doubles and empty lines, and sort.', 'text', (el) => {
    const t = area('', 9, () => run()), r = area('', 9), o = out(), c = (l, v) => { const i = h('input', { type: 'checkbox', checked: v, onchange: () => run() }); return [i, h('label', { className: 'check' }, i, l)]; }, [dup, d1] = c('Remove doubles', true), [emp, d2] = c('Remove empty lines', true), [srt, d3] = c('Sort A to Z', false);
    const run = () => { const src = t.value ? t.value.split('\n').map((s) => s.trim()) : []; let l = src; if (emp.checked) l = l.filter(Boolean); if (dup.checked) l = [...new Set(l)]; if (srt.checked) l = [...l].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); r.value = l.join('\n'); o.replaceChildren(h('p', {}, `${src.length} lines in, ${l.length} out.`)); };
    el.append(field('Your list', t), row(d1, d2, d3), o, field('Clean list', r), row(copy(() => r.value))); run();
  }),
  T('Text', 'json', 'JSON tidy', 'Check JSON, then make it neat or small.', '.json', (el, files) => {
    const t = area('', 14), o = out(), go = (n) => { try { t.value = JSON.stringify(JSON.parse(t.value), null, n); o.replaceChildren(h('p', { className: 'good' }, 'Valid JSON.')); } catch (e) { problem(o, e); } };
    pick(el, { accept: '.json,application/json', text: 'Choose a JSON file' }, async (f) => { t.value = await f.text(); go(2); }, files);
    el.append(field('Or paste JSON', t), row(button('Make neat', () => go(2), true), button('Make small', () => go(0)), copy(() => t.value)), o);
  }),
  T('Text', 'csv-to-json', 'CSV to JSON', 'Turn a sheet into JSON. The first row gives the names.', '.csv', (el, files) => {
    const t = area('', 9, () => run()), r = area('', 11), run = () => { r.value = t.value.trim() ? JSON.stringify(csvToJson(t.value), null, 2) : ''; };
    pick(el, { accept: '.csv,text/csv', text: 'Choose a CSV file' }, async (f) => { t.value = await f.text(); run(); }, files);
    el.append(field('Or paste CSV', t), field('JSON', r), row(button('Save', () => saveText(r.value, 'data.json'), true), copy(() => r.value)));
  }),

  T('Handy', 'invoice', 'Invoice maker', 'Invoices, quotes and receipts as a PDF.', 'text', big('pdf', 'invoice')),
  T('Handy', 'qr', 'QR code', 'Make a QR code from a link or any text.', 'text', (el) => {
    const c = h('canvas', { className: 'shot qr' }), o = out(), t = h('input', { type: 'text', value: 'https://shihaanhussain.com', oninput: () => run() });
    const run = async () => { try { const Q = (await import('qrcode')).default; if (!t.value) return; await Q.toCanvas(c, t.value, { width: 640, margin: 3 }); c.removeAttribute('style'); o.replaceChildren(); } catch { problem(o, 'That is too long for a QR code.'); } };
    el.append(field('Link or text', t), c, o, row(button('Save', async () => save(await blobOf(c, 'image/png'), 'qr-code.png'), true))); run();
  }),
  T('Handy', 'password', 'Password maker', 'Strong passwords, made on your device and never stored.', 'none', (el) => {
    const r = h('output', { className: 'big' }), n = range(8, 40, 18, () => run()), lab = h('p'), S = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%&*-_=+?'], sym = h('input', { type: 'checkbox', checked: true, onchange: () => run() });
    const run = () => { lab.textContent = `${n.value} characters`; r.textContent = password(+n.value, sym.checked ? S : S.slice(0, 3)); };
    el.append(r, row(button('Make another', () => run(), true), copy(() => r.textContent)), field('Length', n), lab, h('label', { className: 'check' }, sym, 'Use symbols')); run();
  }),
  T('Handy', 'contrast', 'Contrast check', 'Can people read this text on this colour?', 'none', (el) => {
    const a = h('input', { type: 'color', value: '#eceee8', oninput: () => run() }), b = h('input', { type: 'color', value: '#0f1211', oninput: () => run() }), demo = h('p', { className: 'demo' }, 'Can you read this easily?'), o = out();
    const run = () => { demo.style.cssText = `color:${a.value};background:${b.value}`; const c = contrast(a.value, b.value); o.replaceChildren(facts({ Contrast: `${c.toFixed(2)} : 1`, 'Normal text (4.5)': c >= 4.5 ? 'Pass' : 'Too low', 'Large text (3)': c >= 3 ? 'Pass' : 'Too low' })); };
    el.append(h('div', { className: 'two' }, field('Text', a), field('Background', b)), demo, o); run();
  }),
  T('Handy', 'aspect-ratio', 'Shape and size', 'Find a shape, or the missing side.', 'none', (el) => {
    const i = (v) => h('input', { type: 'number', min: 1, value: v, oninput: () => run() }), w = i(1920), hh = i(1080), nw = i(1280), o = out();
    const run = () => { const a = Math.round(+w.value), b = Math.round(+hh.value); if (!(a > 0 && b > 0)) return o.replaceChildren(); o.replaceChildren(facts({ Shape: ratio(a, b), 'New size': `${nw.value || 0} × ${Math.round((+nw.value || 0) * b / a)}` })); };
    el.append(h('div', { className: 'two' }, field('Width', w), field('Height', hh)), field('New width', nw), o); run();
  }),
  T('Handy', 'link-tags', 'Link tags', 'Add campaign tags so you can see where clicks come from.', 'none', (el) => {
    const i = (v, p) => h('input', { type: 'text', value: v, placeholder: p, oninput: () => run() }), u = i('', 'https://example.com'), s = i('', 'instagram'), m = i('', 'social'), c = i('', 'winter-sale'), r = area('', 3), o = out();
    const run = () => { o.replaceChildren(); r.value = ''; if (!u.value) return; try { const x = new URL(/^https?:/.test(u.value) ? u.value : `https://${u.value}`); [['source', s], ['medium', m], ['campaign', c]].forEach(([k, e]) => e.value.trim() && x.searchParams.set(`utm_${k}`, e.value.trim())); r.value = x.href; } catch { problem(o, 'That link does not look right.'); } };
    el.append(field('Your link', u), field('Where it is posted', s), field('Kind of post', m), field('Campaign', c), field('Tagged link', r), o, row(copy(() => r.value)));
  }),
  T('Handy', 'fingerprint', 'File fingerprint', 'Check that two files are exactly the same.', '*', (el, files) => {
    const o = out(); let last = '';
    const go = async (f) => { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())), x = [...d].map((v) => v.toString(16).padStart(2, '0')).join(''); o.append(h('div', { className: 'line' }, h('span', {}, f.name), h('code', {}, x), last ? h('span', { className: last === x ? 'good' : 'bad' }, last === x ? 'Same as the last file' : 'Different from the last file') : null)); last = x; };
    const input = h('input', { type: 'file', multiple: true, onchange: async () => { for (const f of input.files) await go(f); input.value = ''; } });
    el.append(h('label', { className: 'drop', ondragover: (e) => e.preventDefault(), ondrop: async (e) => { e.preventDefault(); e.stopPropagation(); for (const f of e.dataTransfer.files) await go(f); } }, input, h('strong', {}, 'Choose files'), h('span', {}, 'or drop here. They stay on your device.')), o);
    (async () => { for (const f of files || []) await go(f); })();
  }),
];

export async function openPdf(PDFDocument, f) { try { return await PDFDocument.load(await f.arrayBuffer()); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? `${f.name} is locked with a password.` : `${f.name} could not be opened.`); } }

/* ---------- the page ---------- */
// Everyday words for the same job, so "smaller pdf" finds the compressor.
const ALIAS = { smaller: 'compress shrink smaller', reduce: 'compress shrink', compress: 'compress shrink smaller', merge: 'join merge', combine: 'join merge', cut: 'trim cut crop', trim: 'trim cut', erase: 'remove brush', delete: 'remove', watermark: 'watermark mark', image: 'picture photo', images: 'picture photo', photo: 'photo picture', jpg: 'picture photo convert', png: 'picture photo convert', convert: 'convert to', mp3: 'sound', audio: 'sound', music: 'sound', subtitles: 'caption', edit: 'editor edit fill', bill: 'invoice', signature: 'sign', screenshots: 'screenshot' };
export const search = (q) => { const words = q.toLowerCase().split(/\s+/).filter((w) => w && !/^(a|an|my|the|to|make|of|for|from)$/.test(w)); return TOOLS.filter((t) => { const all = `${t.name} ${t.what} ${t.cat}`.toLowerCase(); return words.every((w) => all.includes(w) || (ALIAS[w] || '').split(' ').some((a) => a && all.includes(a))); }); };
const opens = (t, f) => t.accepts === '*' || t.accepts.split(',').some((a) => (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : a === f.type));

export function start() {
  const $ = (s) => document.querySelector(s), list = $('#list'), panel = $('#panel'), home = $('#home'), file = $('#file'), drop = $('#start');
  const cats = [...new Set(TOOLS.map((t) => t.cat))], sorted = (a) => [...a].sort((x, y) => STARS.includes(y.id) - STARS.includes(x.id)), pic = (t) => `pics/${t.id}.webp`; let held = null, handed = null;
  const tile = (id) => { const t = TOOLS.find((x) => x.id === id); return h('a', { href: `#${id}` }, h('span', {}, h('img', { src: pic(t), alt: '', width: 800, height: 600, decoding: 'async' })), h('strong', {}, t.name), h('p', {}, t.what)); };
  const group = (c, all) => h('section', { id: `cat-${c}` }, h('h2', {}, c === 'PDF' ? 'PDFs' : c), h('div', { className: 'set' }, sorted(all.filter((t) => t.cat === c)).map((t) => h('a', { href: `#${t.id}` }, badge(c), h('span', {}, h('strong', {}, t.name), h('small', {}, t.what))))));
  // Everything, or only what opens the file you gave it.
  const draw = () => {
    const hits = TOOLS.filter((t) => !held || opens(t, held[0]));
    $('#start b').textContent = held ? `${held[0].name}${held.length > 1 ? ` and ${held.length - 1} more` : ''}` : 'Start with a file'; $('#said').textContent = held ? (hits.length ? 'What should happen to it? Pick a tool below.' : 'None of these open that kind of file yet.') : 'Drop it here and see what you can do with it.';
    $('#undo').hidden = !held; drop.classList.toggle('is-held', !!held);
    list.replaceChildren(...(held ? [] : [h('section', {}, h('h2', {}, 'Most useful'), h('div', { className: 'tiles' }, STARS.map(tile)))]), ...cats.filter((c) => hits.some((t) => t.cat === c)).map((c) => group(c, hits)));
  };
  const take = (fl) => { if (!fl.length) return; held = [...fl]; draw(); drop.scrollIntoView({ block: 'nearest' }); };
  const route = () => {
    const id = decodeURIComponent(location.hash.slice(1)), t = TOOLS.find((x) => x.id === id), was = home.hidden; home.hidden = !!t; panel.hidden = !t;
    document.title = t ? `${t.name} | Free tools by Shihaan Hussain` : 'Free tools | Shihaan Hussain';
    if (!t) { panel.replaceChildren(); const at = id.startsWith('cat-') && document.getElementById(id); if (at) at.scrollIntoView(); else if (was || !id) scrollTo(0, 0); return; }
    handed = held; held = null; draw();
    const body = h('div', { className: 'work' }), title = h('h1', { tabIndex: -1 }, t.name);
    panel.replaceChildren(h('a', { href: '#', className: 'back' }, 'All tools'), title, h('p', { className: 'lede' }, t.what), body, h('nav', { className: 'more', 'aria-label': `More for ${t.cat}` }, h('h2', {}, `More for ${t.cat === 'PDF' ? 'PDFs' : t.cat.toLowerCase()}`), h('ul', {}, sorted(TOOLS.filter((x) => x.cat === t.cat && x !== t)).map((x) => h('li', {}, h('a', { href: `#${x.id}` }, x.name))))));
    t.build(body, handed); handed = null; scrollTo(0, 0); title.focus({ preventScroll: true });
  };
  file.addEventListener('change', () => { take([...file.files]); file.value = ''; });
  $('#undo').addEventListener('click', () => { held = null; draw(); file.focus(); });
  addEventListener('hashchange', route);
  addEventListener('dragover', (e) => { e.preventDefault(); if (!home.hidden) home.classList.add('is-over'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) home.classList.remove('is-over'); });
  addEventListener('drop', (e) => { e.preventDefault(); home.classList.remove('is-over'); if (!home.hidden) take(e.dataTransfer.files); });
  $('#n').textContent = TOOLS.length; draw(); route();
}
if (typeof document !== 'undefined' && document.querySelector('#panel')) start();
