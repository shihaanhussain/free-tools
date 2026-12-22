// The video compressor, video to GIF and video to audio. Uses the video chip in your device, through the browser.
import { h, field, select, button, row, out, save, base, problem, pick, clock, size, facts, VID } from './tools.js';
import { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output, QUALITY_HIGH, QUALITY_LOW, QUALITY_MEDIUM, WavOutputFormat, canEncodeAudio } from 'mediabunny';

const num = (value, on, step = 0.1) => h('input', { type: 'number', min: 0, step, value, oninput: on });
async function open(f, sound) {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS });
  try { const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack(), d = await input.computeDuration(); if (!v && !sound) throw 0; return { input, v, a, d, w: v ? await v.getDisplayWidth() : 0, h: v ? await v.getDisplayHeight() : 0 }; }
  catch { input.dispose?.(); throw new Error('That file could not be opened as a video.'); }
}
// Start and end boxes with buttons that read the player.
function times(player, on) {
  const from = num(0, on), to = num(0, on), here = (i) => () => { i.value = player.currentTime.toFixed(1); on?.(); };
  return { from, to, el: h('div', { className: 'two' }, h('div', {}, field('Start (seconds)', from), button('Start here', here(from))), h('div', {}, field('End (seconds)', to), button('End here', here(to)))),
    get(d) { const a = Math.max(0, +from.value || 0), b = Math.min(d, +to.value || d); if (b - a < 0.05) throw new Error('The end must come after the start.'); return [a, b]; } };
}
const player = (tag = 'video') => h(tag, { controls: true, playsInline: true, className: 'shot', hidden: true });
const load = (p, f) => { if (p.src) URL.revokeObjectURL(p.src); p.src = URL.createObjectURL(f); p.hidden = false; };
async function work(o, conv) {
  if (!conv.isValid) throw new Error('Your browser cannot convert this file. Chrome or Edge on a computer handles the most kinds.');
  const bar = h('progress', { max: 1, value: 0 }), left = h('p', {}, 'Starting…'), t = performance.now(); let stopped = false;
  o.replaceChildren(left, bar, row(button('Stop', () => { stopped = true; conv.cancel(); }))); conv.onProgress = (v) => { bar.value = v; const s = (performance.now() - t) / 1000; left.textContent = `${Math.round(v * 100)}%${v > 0.05 && s > 2 ? `, about ${clock(s / v - s)} left` : ''}`; };
  try { await conv.execute(); } catch (e) { if (stopped) { o.replaceChildren(h('p', {}, 'Stopped.')); return null; } throw new Error('Your browser stopped partway. Try a smaller size.', { cause: e }); }
  return (performance.now() - t) / 1000;
}

export function shrink(el, files) {
  let m, f, busy = false; const p = player(), t = times(p), o = out(), info = out(), tall = select([['0', 'Same as now'], ['1080', '1080p'], ['720', '720p'], ['480', '480p']], () => {}), how = select([['mid', 'Balanced'], ['high', 'Looks best'], ['low', 'Smallest']], () => {}), shape = select([['', 'Same as now'], ['9:16', '9:16 tall'], ['1:1', '1:1 square'], ['4:5', '4:5'], ['16:9', '16:9 wide']], () => {}), cap = num('', null, 1), mute = h('input', { type: 'checkbox' });
  const go = async () => {
    if (busy) return; busy = true; const file = f, vid = m;
    try {
      if (!vid) throw new Error('Choose a video first.'); const [start, end] = t.get(vid.d), len = end - start; let w = vid.w, hh = vid.h, crop;
      if (shape.value) { const [a, b] = shape.value.split(':').map(Number), r = a / b; if (w / hh > r) w = hh * r; else hh = w / r; w = Math.floor(w / 2) * 2; hh = Math.floor(hh / 2) * 2; crop = { left: Math.floor((vid.w - w) / 2), top: Math.floor((vid.h - hh) / 2), width: w, height: hh }; }
      const quiet = mute.checked || !vid.a; let k = +tall.value ? Math.min(1, tall.value / Math.min(w, hh)) : 1, rate = { high: QUALITY_HIGH, mid: QUALITY_MEDIUM, low: QUALITY_LOW }[how.value], sound = 128000;
      if (+cap.value > 0) { const bits = cap.value * 8e6 * 0.93 / len; sound = quiet ? 0 : Math.min(128000, Math.max(48000, bits * 0.12)); rate = Math.floor(bits - sound); if (rate < 60000) throw new Error('That is too small for a video this long. Allow more MB, or cut it shorter.'); const fit = Math.sqrt(rate / 1.7 / (w * k * hh * k)); k *= Math.min(1, Math.max(0.2, fit)); }
      const even = (v) => Math.max(2, Math.round(v * k / 2) * 2), aac = quiet || await canEncodeAudio('aac'), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
      const conv = await Conversion.init({ input: vid.input, output, trim: { start, end }, tracks: 'primary', video: { width: even(w), height: even(hh), fit: 'fill', crop, codec: 'avc', bitrate: rate, forceTranscode: true, allowRotationMetadata: false }, audio: quiet ? { discard: true } : { codec: aac ? 'aac' : 'opus', bitrate: sound, forceTranscode: true } });
      const secs = await work(o, conv); if (secs == null) return; const b = new Blob([output.target.buffer], { type: 'video/mp4' }), name = `${base(file)}-${even(w)}x${even(hh)}.mp4`, lost = !quiet && conv.discardedTracks.some((q) => q.track.type === 'audio'), v = h('video', { src: URL.createObjectURL(b), controls: true, playsInline: true, className: 'shot' });
      o.replaceChildren(facts({ Before: size(file.size), After: size(b.size), Size: `${even(w)} × ${even(hh)}`, Took: `${secs.toFixed(1)} s` }), v, ...(lost ? [h('p', { className: 'bad' }, 'Your browser could not keep the sound of this file.')] : []), ...(b.size > file.size && len > vid.d * 0.98 ? [h('p', {}, 'This came out bigger, so the original was already well squeezed. Try “Smallest” or a lower size.')] : []), row(button('Save video', () => save(b, name), true)));
    } catch (e) { problem(o, e); } finally { busy = false; }
  };
  pick(el, { accept: VID, text: 'Choose a video' }, async (x) => { const n = await open(x); m = n; f = x; load(p, x); t.from.value = 0; t.to.value = n.d.toFixed(1); info.replaceChildren(facts({ Size: `${n.w} × ${n.h}`, Length: clock(n.d), File: size(x.size) })); o.replaceChildren(); }, files);
  el.append(p, info, h('div', { className: 'two' }, field('Size', tall), field('Quality', how)), h('div', { className: 'two' }, field('Shape (cuts the edges)', shape), field('Or fit under this many MB', cap)), t.el, h('label', { className: 'check' }, mute, 'Take the sound off'), row(button('Make the video', go, true)), o);
}

export function gif(el, files) {
  let m, f, job = 0; const p = player(), o = out(), t = times(p), wide = select([['480', '480 wide'], ['320', '320 wide'], ['640', '640 wide'], ['800', '800 wide']], () => {}), fps = select([['12', '12 a second'], ['8', '8 a second (small)'], ['20', '20 a second (smooth)']], () => {});
  const go = async () => {
    const me = ++job;
    try {
      if (!m) throw new Error('Choose a video first.'); const [a, b] = t.get(m.d); if (b - a > 30) throw new Error('Keep a GIF under 30 seconds. Longer ones get huge.');
      const { GIFEncoder, quantize, applyPalette } = await import('gifenc'), w = Math.min(+wide.value, m.w), hh = Math.max(1, Math.round(w * m.h / m.w)), n = Math.max(1, Math.floor((b - a) * fps.value)), at = Array.from({ length: n }, (_, i) => a + i / fps.value), sink = new CanvasSink(m.v, { width: w, height: hh, fit: 'fill', poolSize: 2 }), g = GIFEncoder(), bar = h('progress', { max: n, value: 0 }), hundredth = 100 / fps.value; let i = 0, pal;
      o.replaceChildren(h('p', {}, 'Making the GIF…'), bar, row(button('Stop', () => { job++; o.replaceChildren(h('p', {}, 'Stopped.')); })));
      for await (const c of sink.canvasesAtTimestamps(at)) { if (me !== job || !el.isConnected) return; if (!c) continue; const d = c.canvas.getContext('2d').getImageData(0, 0, w, hh).data; pal = quantize(d, 256); g.writeFrame(applyPalette(d, pal), w, hh, { palette: pal, delay: (Math.round((i + 1) * hundredth) - Math.round(i * hundredth)) * 10 }); bar.value = ++i; if (i % 4 === 0) await new Promise((r) => setTimeout(r)); }
      if (!i) throw new Error('No frames could be read from that part.'); g.finish(); const r = new Blob([g.bytes()], { type: 'image/gif' }); o.replaceChildren(h('img', { className: 'shot', src: URL.createObjectURL(r), alt: 'Your GIF' }), h('p', {}, `${w} × ${hh}, ${i} frames, ${size(r.size)}`), row(button('Save GIF', () => save(r, `${base(f)}.gif`), true)));
    } catch (e) { if (me === job) problem(o, e); }
  };
  pick(el, { accept: VID, text: 'Choose a video' }, async (x) => { const n = await open(x); m = n; f = x; load(p, x); t.from.value = 0; t.to.value = Math.min(4, n.d).toFixed(1); o.replaceChildren(); }, files); el.append(p, t.el, h('div', { className: 'two' }, field('Size', wide), field('Frames', fps)), row(button('Make the GIF', go, true)), o);
}

export function audio(el, files) {
  let m, f, busy = false; const p = player(), t = times(p), o = out(), type = select([['m4a', 'M4A (small)'], ['wav', 'WAV (for editing)']], () => {});
  const go = async () => {
    if (busy) return; busy = true;
    try {
      if (!m) throw new Error('Choose a file first.'); if (!m.a) throw new Error('This file has no sound.'); const [start, end] = t.get(m.d), small = type.value === 'm4a'; if (small && !await canEncodeAudio('aac')) throw new Error('Your browser cannot make M4A files. Choose WAV.');
      const output = new Output({ format: small ? new Mp4OutputFormat() : new WavOutputFormat(), target: new BufferTarget() }), conv = await Conversion.init({ input: m.input, output, trim: { start, end }, tracks: 'primary', video: { discard: true }, audio: small ? { codec: 'aac', bitrate: 192000 } : { codec: 'pcm-s16' } });
      if (await work(o, conv) == null) return; const b = new Blob([output.target.buffer], { type: small ? 'audio/mp4' : 'audio/wav' }); o.replaceChildren(h('audio', { src: URL.createObjectURL(b), controls: true }), h('p', {}, `${clock(end - start)}, ${size(b.size)}`), row(button('Save sound', () => save(b, `${base(f)}.${type.value}`), true)));
    } catch (e) { problem(o, e); } finally { busy = false; }
  };
  pick(el, { accept: `${VID},audio/*`, text: 'Choose a video or a sound file' }, async (x) => { const n = await open(x, true); m = n; f = x; load(p, x); t.from.value = 0; t.to.value = n.d.toFixed(1); o.replaceChildren(); }, files); el.append(p, t.el, field('Save as', type), row(button('Get the sound', go, true)), o);
}
