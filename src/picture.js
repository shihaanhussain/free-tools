// The photo editor, the mark remover and the screenshot frame.
import { h, field, select, range, button, row, out, save, base, problem, pick, bitmap, canvas, blobOf, size, EXT, TYPES, IMG } from './tools.js';
import { adjust, LOOKS, NONE } from './adjust.js';
import Filler from './fill.js?worker';

const LABELS = { light: 'Light', contrast: 'Contrast', shadows: 'Shadows', highlights: 'Highlights', warmth: 'Warmth', tint: 'Tint', colour: 'Colour', fade: 'Fade', sharp: 'Sharpen', vignette: 'Dark corners' };
const ONE_WAY = ['fade', 'sharp', 'vignette'];

export function editor(el, files, only) {
  let img, first, f, mode = only || 'look', look = { ...NONE }, undo = [], redo = [], mark = null, stroke = null, busy = false, box = null, before = false;
  const view = h('canvas', { className: 'edit__view' }), top = h('canvas', { className: 'edit__top', tabIndex: 0, 'aria-label': 'Your picture' }), stage = h('div', { className: 'edit__stage' }, view, top);
  const side = h('div', { className: 'edit__side' }), msg = out(), info = h('p', { className: 'edit__info' }), shell = h('div', { hidden: true });
  const clone = (c) => { const [n, x] = canvas(c.width, c.height); x.drawImage(c, 0, 0); return n; };
  const keep = () => { undo.push({ img: clone(img), look: { ...look } }); if (undo.length > 12) undo.shift(); redo = []; };
  const step = (from, to) => { if (!from.length || busy) return; to.push({ img, look: { ...look } }); ({ img, look } = from.pop()); box = mark = null; draw(); panel(); };
  const plain = () => Object.values(look).every((v) => !v);

  let queued = false;
  const draw = () => { if (queued) return; queued = true; requestAnimationFrame(paint); };
  function paint() {
    queued = false; if (!img) return; const src = before ? first : img, k = Math.min(1, 1500 / Math.max(src.width, src.height)); view.width = top.width = Math.max(1, Math.round(src.width * k)); view.height = top.height = Math.max(1, Math.round(src.height * k));
    const x = view.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, view.width, view.height);
    if (!before && !plain()) { const d = x.getImageData(0, 0, view.width, view.height); adjust(d.data, view.width, view.height, look); x.putImageData(d, 0, 0); }
    over(); info.textContent = `${src.width} × ${src.height}`;
    back.disabled = !undo.length || busy; forth.disabled = !redo.length || busy;
  }
  function over() {
    const x = top.getContext('2d'), k = top.width / img.width; x.clearRect(0, 0, top.width, top.height); if (before) return;
    if (mark) { x.globalAlpha = 0.55; x.drawImage(mark, 0, 0, top.width, top.height); x.globalAlpha = 1; }
    if (box && mode === 'crop') {
      const [a, b, w, hh] = [box.x * k, box.y * k, box.w * k, box.h * k]; x.fillStyle = 'rgb(0 0 0 / .6)'; x.fillRect(0, 0, top.width, top.height); x.clearRect(a, b, w, hh);
      x.strokeStyle = '#fff'; x.lineWidth = Math.max(1.5, top.width / 700); x.strokeRect(a, b, w, hh); x.globalAlpha = 0.45; for (const t of [1 / 3, 2 / 3]) { x.beginPath(); x.moveTo(a + w * t, b); x.lineTo(a + w * t, b + hh); x.moveTo(a, b + hh * t); x.lineTo(a + w, b + hh * t); x.stroke(); } x.globalAlpha = 1;
    }
    if (stroke) shape(x, stroke, k);
  }
  function shape(x, s, k) {
    const p = s.pts, a = p[0], b = p.at(-1), w = s.width * k; x.save(); x.strokeStyle = x.fillStyle = s.colour; x.lineWidth = w; x.lineCap = x.lineJoin = 'round';
    if (s.kind === 'Line' || s.kind === 'mark') { x.beginPath(); x.moveTo(a.x * k, a.y * k); for (const q of p) x.lineTo(q.x * k, q.y * k); x.lineTo(b.x * k + 0.01, b.y * k); x.stroke(); }
    else if (s.kind === 'Box' || s.kind === 'Blur') { x.lineJoin = 'miter'; if (s.kind === 'Blur') { x.strokeStyle = '#fff'; x.lineWidth = 2; } x.strokeRect(a.x * k, a.y * k, (b.x - a.x) * k, (b.y - a.y) * k); }
    else if (s.kind === 'Arrow') { const t = Math.atan2(b.y - a.y, b.x - a.x), l = w * 3.6; x.beginPath(); x.moveTo(a.x * k, a.y * k); x.lineTo(b.x * k - Math.cos(t) * l * 0.7, b.y * k - Math.sin(t) * l * 0.7); x.stroke(); x.beginPath(); x.moveTo(b.x * k, b.y * k); for (const d of [0.5, -0.5]) x.lineTo(b.x * k - Math.cos(t + d) * l, b.y * k - Math.sin(t + d) * l); x.closePath(); x.fill(); }
    x.restore();
  }

  /* pointer work */
  const pen = { kind: 'Line', colour: '#e2574c', width: 5, brush: 5 }, words = { text: 'Your words', colour: '#ffffff', size: 8, back: false };
  const pt = (e) => { const r = top.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * img.width, y: (e.clientY - r.top) / r.height * img.height }; };
  const unit = () => Math.max(img.width, img.height) / 400;
  let crop = 'Free';
  top.onpointerdown = (e) => {
    if (busy || before || e.button) return; const p = pt(e);
    if (mode === 'words') { stamp(p); return; }
    if (mode === 'look' || mode === 'turn') return;
    e.preventDefault(); top.setPointerCapture(e.pointerId);
    if (mode === 'crop') { const inside = box && p.x > box.x && p.x < box.x + box.w && p.y > box.y && p.y < box.y + box.h && box.w * box.h < img.width * img.height * 0.98; stroke = null; top.drag = inside ? { dx: p.x - box.x, dy: p.y - box.y } : { from: p }; return; }
    stroke = { kind: mode === 'erase' ? 'mark' : pen.kind, pts: [p], colour: mode === 'erase' ? '#ff2f7d' : pen.colour, width: (mode === 'erase' ? pen.brush : pen.width) * unit() }; over();
  };
  top.onpointermove = (e) => {
    if (!img) return; const p = pt(e), d = top.drag;
    if (d) {
      if (d.from) {
        const c = (v, m) => Math.min(m, Math.max(0, v)), x = c(p.x, img.width), y = c(p.y, img.height); let w = x - d.from.x, hh = y - d.from.y;
        if (crop !== 'Free') { const [a, b] = crop.split(':').map(Number), r = a / b, sx = Math.sign(w) || 1, sy = Math.sign(hh) || 1; let W = Math.min(Math.max(Math.abs(w), Math.abs(hh) * r), sx > 0 ? img.width - d.from.x : d.from.x); let H = W / r; const room = sy > 0 ? img.height - d.from.y : d.from.y; if (H > room) { H = room; W = H * r; } w = W * sx; hh = H * sy; }
        box = { x: Math.min(d.from.x, d.from.x + w), y: Math.min(d.from.y, d.from.y + hh), w: Math.abs(w), h: Math.abs(hh) };
      } else { box.x = Math.min(img.width - box.w, Math.max(0, p.x - d.dx)); box.y = Math.min(img.height - box.h, Math.max(0, p.y - d.dy)); }
      over(); return;
    }
    if (stroke) { if (stroke.kind === 'Line' || stroke.kind === 'mark') stroke.pts.push(p); else stroke.pts[1] = p; over(); }
  };
  top.onpointerup = top.onpointercancel = () => {
    if (top.drag) { top.drag = null; if (box && (box.w < 8 || box.h < 8)) box = null; over(); return; }
    if (!stroke) return; const s = stroke; stroke = null;
    if (s.kind === 'mark') { if (!mark) [mark] = canvas(img.width, img.height); shape(mark.getContext('2d'), s, 1); over(); return; }
    if (s.pts.length < 2 && s.kind !== 'Line') { over(); return; }
    keep(); const x = img.getContext('2d');
    if (s.kind === 'Blur') { const [a, b] = [s.pts[0], s.pts.at(-1)], X = Math.max(0, Math.round(Math.min(a.x, b.x))), Y = Math.max(0, Math.round(Math.min(a.y, b.y))), W = Math.min(img.width - X, Math.round(Math.abs(a.x - b.x))), H = Math.min(img.height - Y, Math.round(Math.abs(a.y - b.y))); if (W > 1 && H > 1) { const cell = Math.max(W, H) / 7, [t, tx] = canvas(Math.max(1, W / cell), Math.max(1, H / cell)); tx.drawImage(img, X, Y, W, H, 0, 0, t.width, t.height); x.imageSmoothingEnabled = false; x.drawImage(t, X, Y, W, H); x.imageSmoothingEnabled = true; } }
    else shape(x, s, 1);
    draw();
  };
  function stamp(p) {
    if (!words.text.trim()) return; keep(); const x = img.getContext('2d'), px = words.size / 100 * Math.min(img.width, img.height) * 1.2, lines = words.text.split('\n'); x.font = `700 ${px}px Manrope, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((t, i) => { const y = p.y + (i - (lines.length - 1) / 2) * px * 1.25; if (words.back) { const w = x.measureText(t).width; x.fillStyle = 'rgb(0 0 0 / .72)'; x.beginPath(); x.roundRect(p.x - w / 2 - px * 0.4, y - px * 0.64, w + px * 0.8, px * 1.26, px * 0.2); x.fill(); } x.fillStyle = words.colour; x.fillText(t, p.x, y); }); draw();
  }

  /* bigger jobs */
  const turn = (rad, fx = 1, fy = 1) => { keep(); const q = Math.abs(Math.sin(rad)) > 0.9, [c, x] = canvas(q ? img.height : img.width, q ? img.width : img.height); x.translate(c.width / 2, c.height / 2); x.rotate(rad); x.scale(fx, fy); x.drawImage(img, -img.width / 2, -img.height / 2); img = c; box = mark = null; draw(); };
  const level = (deg) => { if (!deg) return; keep(); const a = deg * Math.PI / 180, w = img.width, hh = img.height, k = Math.max(Math.cos(Math.abs(a)) + Math.sin(Math.abs(a)) * hh / w, Math.cos(Math.abs(a)) + Math.sin(Math.abs(a)) * w / hh), [c, x] = canvas(w, hh); x.translate(w / 2, hh / 2); x.rotate(a); x.scale(k, k); x.drawImage(img, -w / 2, -hh / 2); img = c; draw(); };
  const cut = () => { if (!box) { msg.replaceChildren(h('p', {}, 'Drag across the picture to choose what to keep.')); return; } keep(); const [c, x] = canvas(box.w, box.h); x.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height); img = c; box = null; msg.replaceChildren(); draw(); };
  async function erase() {
    if (busy) return; if (!mark) { msg.replaceChildren(h('p', {}, 'Brush over the thing you want gone first.')); return; }
    const W = img.width, H = img.height, m = mark.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return; const pad = Math.max(90, Math.round(Math.max(x1 - x0, y1 - y0) * 0.9)); x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
    // Very large areas are filled at a smaller size, then scaled up, so the page never stalls.
    const w = x1 - x0, hh = y1 - y0, k = Math.min(1, Math.sqrt(1.6e6 / (w * hh))), [c, x] = canvas(w * k, hh * k); x.drawImage(img, x0, y0, w, hh, 0, 0, c.width, c.height);
    const [n, nx] = canvas(c.width, c.height); nx.drawImage(mark, x0, y0, w, hh, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), md = nx.getImageData(0, 0, c.width, c.height).data, mask = Uint8Array.from({ length: c.width * c.height }, (_, i) => (md[i * 4 + 3] > 20 ? 1 : 0));
    if (mask.every(Boolean)) { problem(msg, 'Leave some of the picture unmarked, so there is something to fill from.'); return; }
    busy = true; const bar = h('progress', { max: 1, value: 0 }); msg.replaceChildren(h('p', {}, 'Filling the gap…'), bar); draw(); const wk = new Filler();
    try {
      const got = await new Promise((ok, no) => { wk.onmessage = ({ data }) => (data.data ? ok(data.data) : (bar.value = data.step)); wk.onerror = () => no(new Error('That did not work. Try a smaller area.')); wk.postMessage({ data: d.data, mask, w: c.width, h: c.height }); });
      if (!el.isConnected) return; keep(); d.data.set(got); for (let i = 0; i < mask.length; i++) if (!mask[i]) d.data[i * 4 + 3] = 0; x.putImageData(d, 0, 0); img.getContext('2d').drawImage(c, x0, y0, w, hh); mark = null; msg.replaceChildren(h('p', { className: 'good' }, 'Done. If you can still see an edge, brush over it and fill again.'));
    } catch (e) { problem(msg, e); } finally { wk.terminate(); busy = false; draw(); }
  }

  /* the panel for each mode */
  const colour = (v, on) => h('input', { type: 'color', value: v, oninput: (e) => on(e.target.value) });
  const pads = {
    look: () => [h('div', { className: 'pills' }, Object.entries(LOOKS).map(([n, v]) => button(n, () => { keep(); look = { ...NONE, ...v }; draw(); panel(); }))),
      ...Object.keys(NONE).map((k) => { const r = range(ONE_WAY.includes(k) ? 0 : -100, 100, look[k], () => { look[k] = +r.value; draw(); }); r.onpointerdown = r.onkeydown = () => { const l = undo.at(-1); if (!l || l.img !== r.last) { keep(); r.last = undo.at(-1).img; } }; r.ondblclick = () => { r.value = look[k] = 0; draw(); }; return field(LABELS[k], r); }), h('p', { className: 'dim' }, 'Double-click a slider to put it back to zero.')],
    crop: () => [field('Shape', select(['Free', '1:1', '16:9', '9:16', '4:5', '4:3', '3:2'], (e) => { crop = e.target.value; box = null; over(); }, crop)), h('p', {}, 'Drag across the picture. Drag inside the frame to move it.'), button('Crop', cut, true)],
    turn: () => { const r = range(-15, 15, 0, () => { view.style.transform = `rotate(${r.value}deg)`; }, 0.1); r.onchange = () => { view.style.transform = ''; level(+r.value); r.value = 0; }; return [row(button('Turn left', () => turn(-Math.PI / 2)), button('Turn right', () => turn(Math.PI / 2))), row(button('Mirror', () => turn(0, -1)), button('Flip', () => turn(0, 1, -1))), field('Straighten', r)]; },
    draw: () => [field('Draw a', select(['Line', 'Arrow', 'Box', ['Blur', 'Blocky blur, to hide a face']], (e) => { pen.kind = e.target.value; }, pen.kind)), field('Colour', colour(pen.colour, (v) => { pen.colour = v; })), field('Thickness', range(1, 20, pen.width, (e) => { pen.width = +e.target.value; })), h('p', { className: 'dim' }, 'To hide private words or numbers, draw a thick line over them. Blur can sometimes be undone.')],
    words: () => [field('Words', h('textarea', { rows: 2, value: words.text, oninput: (e) => { words.text = e.target.value; } })), field('Colour', colour(words.colour, (v) => { words.colour = v; })), field('Size', range(2, 30, words.size, (e) => { words.size = +e.target.value; })), h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: words.back, onchange: (e) => { words.back = e.target.checked; } }), 'Dark box behind'), h('p', {}, 'Click the picture to place them.')],
    erase: () => [h('p', {}, 'Brush over a mark, a spot or a stray object. Go a little past its edges, then fill. It works best on small marks. A big object can leave a trace.'), field('Brush size', range(1, 40, pen.brush, (e) => { pen.brush = +e.target.value; })), row(button('Fill the gap', erase, true), button('Clear brush', () => { mark = null; over(); })), h('p', { className: 'dim' }, 'Only for pictures that are yours, or that you have permission to change.')],
  };
  const tabs = { look: 'Look', crop: 'Crop', turn: 'Turn', draw: 'Draw', words: 'Words', erase: 'Remove' };
  function panel() { side.replaceChildren(...(only ? [] : [h('div', { className: 'pills', role: 'group', 'aria-label': 'What to do' }, Object.entries(tabs).map(([k, t]) => { const b = button(t, () => { mode = k; box = mark = stroke = null; panel(); draw(); }); b.setAttribute('aria-pressed', mode === k); return b; }))]), h('div', { className: 'edit__pad' }, pads[mode]())); top.dataset.mode = mode; }

  const back = button('Undo', () => step(undo, redo)), forth = button('Redo', () => step(redo, undo)), hold = button('Hold to see before', () => {});
  const peek = (v) => () => { if (before !== v) { before = v; draw(); } }; hold.onpointerdown = peek(true); hold.onpointerup = hold.onpointerleave = hold.onblur = peek(false); hold.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') peek(true)(); }; hold.onkeyup = peek(false);
  const type = select(TYPES, () => {}, 'image/jpeg'), q = range(40, 100, 90, () => {});
  const done = button('Save picture', async () => {
    if (busy) return; done.disabled = true; done.textContent = 'Saving…'; await new Promise((r) => setTimeout(r, 30));
    try { const [c, x] = canvas(img.width, img.height); if (type.value === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0); if (!plain()) { const d = x.getImageData(0, 0, c.width, c.height); adjust(d.data, c.width, c.height, look); x.putImageData(d, 0, 0); } const r = await blobOf(c, type.value, q.value / 100); save(r, `${base(f)}-edited.${EXT[r.type]}`); msg.replaceChildren(h('p', { className: 'good' }, `Saved, ${size(r.size)}.`)); } catch (e) { problem(msg, e); }
    done.disabled = false; done.textContent = 'Save picture';
  }, true);
  shell.onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/^(textarea|text)$/.test(e.target.type)) { e.preventDefault(); if (e.shiftKey) step(redo, undo); else step(undo, redo); } };
  pick(el, { accept: IMG, text: 'Choose a picture' }, async (x) => { const b = await bitmap(x); f = x; let c; [img, c] = canvas(b.width, b.height); c.drawImage(b, 0, 0); first = clone(img); undo = []; redo = []; look = { ...NONE }; box = mark = null; shell.hidden = false; msg.replaceChildren(); panel(); draw(); }, files);
  shell.append(h('div', { className: 'edit' }, h('div', {}, stage, row(back, forth, hold, info)), side), msg, h('div', { className: 'two' }, field('Save as', type), field('Quality (PNG ignores this)', q)), row(done)); el.append(shell);
}
export const eraser = (el, files) => editor(el, files, 'erase');

const BACKS = { Forest: ['#16302a', '#8fb650'], Ember: ['#2a0f0c', '#e2574c'], Dusk: ['#1a1b3a', '#e98a5b'], Sea: ['#0b2233', '#4fb0c6'], Paper: ['#fbfcf9', '#d6dacf'], Ink: ['#101311', '#2b322d'] };
export function frame(el, files) {
  let b, f, c; const o = out(), run = () => {
    if (!b) return; const pad = Math.max(b.width, b.height) * space.value / 100, bar = top.checked ? Math.max(28, b.width * 0.032) : 0, w = b.width + pad * 2, hh = b.height + bar + pad * 2; let W = w, H = hh;
    if (shape.value !== 'fit') { const [p, q] = shape.value.split(':').map(Number), r = p / q; if (w / hh > r) H = w / r; else W = hh * r; }
    const k = Math.min(1, 6000 / Math.max(W, H)); let x; [c, x] = canvas(W * k, H * k); x.scale(k, k); const g = x.createLinearGradient(0, 0, W, H), [s, e] = BACKS[back.value]; g.addColorStop(0, s); g.addColorStop(1, e); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const X = (W - b.width) / 2, Y = (H - b.height - bar) / 2, r = Math.min(b.width, b.height) * round.value / 100; x.save(); x.shadowColor = 'rgb(0 0 0 / .45)'; x.shadowBlur = pad * 0.55 * k; x.shadowOffsetY = pad * 0.2 * k; x.fillStyle = '#1b1f1d'; x.beginPath(); x.roundRect(X, Y, b.width, b.height + bar, r); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(X, Y, b.width, b.height + bar, r); x.clip();
    if (bar) { x.fillStyle = '#e9ebe5'; x.fillRect(X, Y, b.width, bar); ['#e2574c', '#e6b34a', '#8fb650'].forEach((v, i) => { x.fillStyle = v; x.beginPath(); x.arc(X + bar * (0.75 + i * 0.7), Y + bar / 2, bar * 0.2, 0, 7); x.fill(); }); }
    x.drawImage(b, X, Y + bar); x.restore(); c.className = 'shot'; o.replaceChildren(c, h('p', {}, `${c.width} × ${c.height}`));
  };
  const back = select(Object.keys(BACKS), run), space = range(0, 25, 8, run), round = range(0, 10, 2, run, 0.5), shape = select([['fit', 'Fit the picture'], '16:9', '1:1', '4:5', '9:16'], run), top = h('input', { type: 'checkbox', checked: true, onchange: run });
  pick(el, { accept: IMG, text: 'Choose a screenshot' }, async (x) => { b = await bitmap(x); f = x; run(); }, files);
  el.append(h('div', { className: 'two' }, field('Background', back), field('Shape', shape)), field('Space around it', space), field('Round corners', round), h('label', { className: 'check' }, top, 'Window bar on top'), row(button('Save', async () => { if (!c) return; try { save(await blobOf(c, 'image/png'), `${base(f)}-framed.png`); } catch (e) { problem(o, e); } }, true)), o);
}
