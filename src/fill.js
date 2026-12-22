// Fills a hole in a picture with matching texture from around it.
// Patch matching from coarse to fine (after Wexler 2007 and Barnes 2009). No model, no network.
const R = 3; // patch radius: 7 × 7

function half(im) {
  const w = Math.max(1, im.w >> 1), h = Math.max(1, im.h >> 1), px = new Float32Array(w * h * 3), hole = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0, holes = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const p = Math.min(im.h - 1, y * 2 + j) * im.w + Math.min(im.w - 1, x * 2 + i);
      if (im.hole[p]) { holes++; continue; }
      r += im.px[p * 3]; g += im.px[p * 3 + 1]; b += im.px[p * 3 + 2]; n++;
    }
    const q = y * w + x; hole[q] = holes ? 1 : 0;
    if (n) { px[q * 3] = r / n; px[q * 3 + 1] = g / n; px[q * 3 + 2] = b / n; }
  }
  return { w, h, px, hole };
}

// First guess on the smallest picture: grow the edge colours inwards.
function grow(im) {
  const { w, h, px } = im, left = Uint8Array.from(im.hole); let more = true;
  while (more) {
    more = false; const done = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (!left[p]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (left[q]) continue; r += px[q * 3]; g += px[q * 3 + 1]; b += px[q * 3 + 2]; n++; }
      if (n) { px[p * 3] = r / n; px[p * 3 + 1] = g / n; px[p * 3 + 2] = b / n; done.push(p); }
    }
    for (const p of done) { left[p] = 0; more = true; }
  }
}

function level(im, prev, rounds, random) {
  const { w, h, px, hole } = im, n = w * h;
  // Places a patch may be copied from: fully inside the picture, touching no hole.
  const sum = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0, s = 0; x < w; x++) { s += hole[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + s; }
  const holes = (x0, y0, x1, y1) => sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
  const ok = new Uint8Array(n), src = [], need = [], at = new Int32Array(n).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (x >= R && y >= R && x < w - R && y < h - R && !holes(x - R, y - R, x + R + 1, y + R + 1)) { ok[p] = 1; src.push(p); }
    if (holes(Math.max(0, x - R), Math.max(0, y - R), Math.min(w, x + R + 1), Math.min(h, y + R + 1))) { at[p] = need.length; need.push(p); }
  }
  if (!src.length) return null;
  // Trust: real pixels count fully, invented ones less the deeper they sit. The fill then grows in from the rim.
  const trust = new Float32Array(n).fill(1), deep = new Int32Array(n);
  for (let p = 0; p < n; p++) if (hole[p]) { const x = p % w, y = (p / w) | 0; deep[p] = 1 + Math.min(x ? deep[p - 1] : 1e6, y ? deep[p - w] : 1e6); }
  for (let p = n - 1; p >= 0; p--) if (hole[p]) { const x = p % w; deep[p] = Math.min(deep[p], 1 + Math.min(x < w - 1 ? deep[p + 1] : 1e6, p + w < n ? deep[p + w] : 1e6)); trust[p] = Math.max(0.02, 0.8 ** deep[p]); }
  const any = () => src[Math.floor(random() * src.length)];
  // Colours never seen around the hole do not belong in it.
  const rim = need.filter((p) => !hole[p]), every = Math.max(1, Math.floor(rim.length / 90)), seen = rim.filter((_, i) => i % every === 0).map((p) => [px[p * 3], px[p * 3 + 1], px[p * 3 + 2]]), odd = new Float32Array(n).fill(-1);
  const strange = (q) => { if (odd[q] < 0) { let m = 1e9; for (const s of seen) { const r = px[q * 3] - s[0], g = px[q * 3 + 1] - s[1], b = px[q * 3 + 2] - s[2], d = r * r + g * g + b * b; if (d < m) m = d; } odd[q] = Math.min(6000, Math.max(0, m - 150) * 3); } return odd[q]; };
  // Nearby places are the likelier match, so far ones pay a little extra. How busy a patch may be is set by the rim.
  const size = Math.sqrt(hole.reduce((a, v) => a + v, 0)) + 4, far = 700 / (size * size * 9);
  const dist = (a, b, best) => {
    const ax = a % w, ay = (a / w) | 0, bx = b % w, by = (b / w) | 0; let d = 0, c = 0; const away = Math.min(1400, ((ax - bx) ** 2 + (ay - by) ** 2) * far) + strange(b); if (away >= best) return Infinity;
    for (let j = -R; j <= R; j++) {
      const Y = ay + j; if (Y < 0 || Y >= h) continue;
      for (let i = -R; i <= R; i++) { const X = ax + i; if (X < 0 || X >= w) continue; const t = trust[Y * w + X], p = (Y * w + X) * 3, q = ((by + j) * w + bx + i) * 3, r = px[p] - px[q], g = px[p + 1] - px[q + 1], l = px[p + 2] - px[q + 2]; d += t * (r * r + g * g + l * l); c += t; }
      if (d > best * 49) return Infinity; // more than any full patch could cost
    }
    return d / c + away;
  };
  const best = new Int32Array(need.length), cost = new Float32Array(need.length);
  for (let k = 0; k < need.length; k++) {
    let q = -1;
    if (prev) {
      const x = need[k] % w, y = (need[k] / w) | 0, o = prev.at[Math.min(prev.h - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1)];
      if (o >= 0) { const s = prev.best[o], X = (s % prev.w) * 2 + (x & 1), Y = ((s / prev.w) | 0) * 2 + (y & 1); if (X < w && Y < h && ok[Y * w + X]) q = Y * w + X; }
    }
    best[k] = q < 0 ? any() : q;
  }
  const vote = () => {
    const acc = new Float32Array(n * 3), wt = new Float32Array(n);
    for (let k = 0; k < need.length; k++) {
      const p = need[k], q = best[k], x = p % w, y = (p / w) | 0, m = trust[p] / (30 + cost[k]) ** 2;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const t = Y * w + X; if (!hole[t]) continue;
        const s = (q + j * w + i) * 3, f = m * Math.exp(-(i * i + j * j) / 5); acc[t * 3] += px[s] * f; acc[t * 3 + 1] += px[s + 1] * f; acc[t * 3 + 2] += px[s + 2] * f; wt[t] += f;
      }
    }
    for (let t = 0; t < n; t++) if (hole[t] && wt[t]) { px[t * 3] = acc[t * 3] / wt[t]; px[t * 3 + 1] = acc[t * 3 + 1] / wt[t]; px[t * 3 + 2] = acc[t * 3 + 2] / wt[t]; }
  };
  if (prev) vote();
  for (let r = 0; r < rounds; r++) {
    for (let k = 0; k < need.length; k++) cost[k] = dist(need[k], best[k], Infinity);
    for (let pass = 0; pass < 2; pass++) {
      const back = pass % 2, step = back ? 1 : -1;
      for (let m = 0; m < need.length; m++) {
        const k = back ? need.length - 1 - m : m, p = need[k], x = p % w; let b = best[k], c = cost[k];
        const look = (q) => { if (q < 0 || q >= n || !ok[q] || q === b) return; const d = dist(p, q, c); if (d < c) { c = d; b = q; } };
        if (x + step >= 0 && x + step < w && at[p + step] >= 0) look(best[at[p + step]] - step);
        const v = p + step * w; if (v >= 0 && v < n && at[v] >= 0) look(best[at[v]] - step * w);
        for (let s = Math.max(w, h) >> 1; s >= 1; s >>= 1) {
          const X = (b % w) + Math.round((random() * 2 - 1) * s), Y = ((b / w) | 0) + Math.round((random() * 2 - 1) * s);
          if (X >= 0 && Y >= 0 && X < w && Y < h) look(Y * w + X);
        }
        best[k] = b; cost[k] = c;
      }
    }
    vote();
  }
  return { w, h, at, best };
}

// The copied texture can be a shade off. Spread the difference seen at the rim smoothly across the hole.
function blend(im) {
  const { w, h, px, hole } = im, n = w * h, list = []; for (let p = 0; p < n; p++) if (hole[p]) list.push(p);
  const near = (p) => { const x = p % w, o = []; if (x) o.push(p - 1); if (x < w - 1) o.push(p + 1); if (p >= w) o.push(p - w); if (p < n - w) o.push(p + w); return o; };
  const e = new Float32Array(n * 3), rim = new Float32Array(n * 4), box = (p, inside, c) => { const x = p % w, y = (p / w) | 0; let s = 0, m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (hole[q] === inside) { s += px[q * 3 + c]; m++; } } return s / m; };
  for (const p of list) for (const q of near(p)) if (!hole[q]) {
    const d = [0, 1, 2].map((c) => box(q, 0, c) - box(p, 1, c)); if (Math.max(...d.map(Math.abs)) > 34) continue; // an edge, not a shade
    for (let c = 0; c < 3; c++) rim[p * 4 + c] += d[c]; rim[p * 4 + 3]++;
  }
  const kin = list.map((p) => near(p).filter((q) => hole[q])), turns = Math.min(500, 60 + Math.round(Math.sqrt(list.length) * 2));
  for (let t = 0; t < turns; t++) for (let k = 0; k < list.length; k++) {
    const p = list[k], z = kin[k], m = rim[p * 4 + 3], all = z.length + m; if (!all) continue;
    for (let c = 0; c < 3; c++) { let s = rim[p * 4 + c]; for (const q of z) s += e[q * 3 + c]; e[p * 3 + c] += 1.85 * (s / all - e[p * 3 + c]); }
  }
  for (const p of list) for (let c = 0; c < 3; c++) px[p * 3 + c] += e[p * 3 + c];
}

// data: RGBA bytes. mask: 1 where the picture must be filled. Returns new RGBA bytes.
export function fill(data, mask, w, h, onStep = () => {}) {
  let seed = 7; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const px = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) px[i * 3 + c] = data[i * 4 + c];
  const all = [{ w, h, px, hole: Uint8Array.from(mask) }];
  while (Math.min(all.at(-1).w, all.at(-1).h) > 36 && all.length < 8) {
    const next = half(all.at(-1)); if (next.hole.reduce((a, b) => a + b, 0) > next.w * next.h * 0.6) break; all.push(next);
  }
  grow(all.at(-1)); let prev = null;
  for (let l = all.length - 1; l >= 0; l--) {
    const big = all[l].hole.reduce((a, b) => a + b, 0) > 60000, got = level(all[l], prev, l === all.length - 1 ? 10 : big ? 1 : l > 1 ? 5 : 2, random);
    if (got) prev = got; else if (prev || l < all.length - 1) grow(all[l]);
    onStep((all.length - l) / all.length);
  }
  blend(all[0]);
  const out = new Uint8ClampedArray(data);
  for (let i = 0; i < w * h; i++) if (mask[i]) { for (let c = 0; c < 3; c++) out[i * 4 + c] = all[0].px[i * 3 + c]; out[i * 4 + 3] = 255; }
  return out;
}
if (typeof WorkerGlobalScope !== 'undefined') onmessage = ({ data: d }) => { const r = fill(d.data, d.mask, d.w, d.h, (step) => postMessage({ step })); postMessage({ data: r }, [r.buffer]); };
