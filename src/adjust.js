// Light and colour changes on raw RGBA bytes. Every value runs from -100 to 100, and 0 changes nothing.
export const NONE = { light: 0, contrast: 0, shadows: 0, highlights: 0, warmth: 0, tint: 0, colour: 0, fade: 0, sharp: 0, vignette: 0 };
export const LOOKS = {
  None: {}, Clean: { light: 8, contrast: 10, shadows: 18, colour: 12, sharp: 20 }, Punch: { contrast: 28, colour: 32, shadows: 8, sharp: 25 }, Warm: { warmth: 32, light: 5, contrast: 6, colour: 8 },
  Cool: { warmth: -30, contrast: 10, colour: -8 }, Film: { fade: 38, contrast: 14, warmth: 12, colour: -18, vignette: 25 }, Night: { light: -12, contrast: 24, warmth: -22, vignette: 45, highlights: -20 }, 'Black and white': { colour: -100, contrast: 22, shadows: 6 },
};
export function adjust(d, w, h, a) {
  const v = { ...NONE, ...a }, lut = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
  const k = v.contrast >= 0 ? 1 + v.contrast / 80 : 1 + v.contrast / 140, warm = v.warmth / 100, tint = v.tint / 100;
  for (let i = 0; i < 256; i++) {
    let t = i / 255; t = t ** (2 ** (-v.light / 90)); t = (t - 0.5) * k + 0.5; t = Math.min(1, Math.max(0, t));
    t += (v.shadows / 100) * 0.55 * t * (1 - t) ** 3 * 2.4 + (v.highlights / 100) * 0.55 * (1 - t) * t ** 3 * 2.4; t = t * (1 - v.fade / 400) + v.fade / 900;
    lut[0][i] = 255 * t * (1 + warm * 0.18 + tint * 0.06); lut[1][i] = 255 * t * (1 + warm * 0.02 - tint * 0.12); lut[2][i] = 255 * t * (1 - warm * 0.2 + tint * 0.06);
  }
  const s = 1 + v.colour / 100, vig = v.vignette / 100, cx = w / 2, cy = h / 2, far = cx * cx + cy * cy;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    let r = lut[0][d[i]], g = lut[1][d[i + 1]], b = lut[2][d[i + 2]];
    if (s !== 1) { const l = 0.299 * r + 0.587 * g + 0.114 * b; r = l + (r - l) * s; g = l + (g - l) * s; b = l + (b - l) * s; }
    if (vig) { const m = 1 - vig * (((x - cx) ** 2 + (y - cy) ** 2) / far) ** 1.3 * 0.85; r *= m; g *= m; b *= m; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  if (v.sharp > 0) {
    const q = v.sharp / 160, c = new Uint8ClampedArray(d), row = w * 4;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * row + x * 4; for (let n = i; n < i + 3; n++) d[n] = c[n] * (1 + 4 * q) - q * (c[n - 4] + c[n + 4] + c[n - row] + c[n + row]); }
  }
  return d;
}
