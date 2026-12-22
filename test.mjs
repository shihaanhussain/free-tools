// npm test
import assert from 'node:assert/strict';
import * as t from './src/tools.js';

assert.equal(t.words('  one two\nthree '), 3); assert.equal(t.words(''), 0);
assert.equal(t.clock(59.6), '1:00'); assert.equal(t.ratio(1920, 1080), '16:9');
const srt = '1\r\n00:00:01,000 --> 00:00:02,500\r\nHello <i>you</i>\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nTwo\r\nlines\r\n';
const cues = t.parseCaptions(srt);
assert.equal(cues.length, 2); assert.equal(t.captionsToText(cues), 'Hello you Two lines');
assert.match(t.toSrt(cues, 1500), /00:00:02,500 --> 00:00:04,000/); assert.match(t.toSrt(cues, -5000), /00:00:00,000/);
assert.equal(t.parseCaptions('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nHi')[0].from, 1000);
assert.deepEqual(t.csvToJson('a,b\n"x, ""y""",2\n'), [{ a: 'x, "y"', b: '2' }]);
assert.deepEqual(t.csvToJson('a,b\n1'), [{ a: '1', b: '' }]);
assert.equal(t.checkChapters('0:00 A\n0:45 B\n2:10 C').problems.length, 0);
assert.equal(t.checkChapters('0:05 A\n0:07 B').problems.length, 3);
assert.deepEqual(t.pageList('1-3, 5, 4-3', 5), [0, 1, 2, 4, 3, 2]);
assert.throws(() => t.pageList('9', 5)); assert.throws(() => t.pageList('x', 5)); assert.throws(() => t.pageList('0-2', 5));
assert.equal(t.contrast('#000000', '#ffffff'), 21);
for (let i = 0; i < 200; i++) { const p = t.password(12, ['ab', 'AB', '12', '!?']); assert.equal(p.length, 12); assert.ok(/[ab]/.test(p) && /[AB]/.test(p) && /[12]/.test(p) && /[!?]/.test(p)); }
assert.equal(t.cases['Title Case']('the lord of THE rings'), 'The Lord of the Rings');
assert.equal(t.cases['Sentence case']('HELLO THERE. i am here'), 'Hello there. I am here');
assert.equal(t.cases['file-name-case']('Café Noir, v2!'), 'cafe-noir-v2');
assert.equal(new Set(t.TOOLS.map((x) => x.id)).size, t.TOOLS.length);
console.log('ok', t.TOOLS.length, 'tools');

// the bigger tools: colour, gap filling, zips
const { adjust, NONE } = await import('./src/adjust.js'), { fill } = await import('./src/fill.js'), { zip } = await import('./src/zip.js');
const px = new Uint8ClampedArray([10, 100, 200, 255, 0, 0, 0, 255, 255, 255, 255, 255, 90, 90, 90, 255]);
assert.ok(adjust(new Uint8ClampedArray(px), 2, 2, NONE).every((v, i) => Math.abs(v - px[i]) <= 1), 'zero changes nothing');
const W = 96, wall = new Uint8ClampedArray(W * W * 4), gap = new Uint8Array(W * W);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = y * W + x, v = (x >> 3) % 2 ? 200 : 60, bad = x > 36 && x < 60 && y > 36 && y < 60; gap[p] = bad; wall.set(bad ? [255, 0, 0, 255] : [v, v, v, 255], p * 4); }
const mended = fill(wall, gap, W, W); let off = 0, many = 0;
for (let y = 37; y < 60; y++) for (let x = 37; x < 60; x++) { off += Math.abs(mended[(y * W + x) * 4 + 1] - ((x >> 3) % 2 ? 200 : 60)); many++; }
assert.ok(off / many < 20, `stripes carry on through the gap (off by ${(off / many).toFixed(1)})`);
assert.equal(mended[0], wall[0]);
const z = new Uint8Array(await zip([{ name: 'a.txt', data: Uint8Array.of(1) }, { name: 'a.txt', data: Uint8Array.of(2) }]).arrayBuffer());
assert.ok(new TextDecoder('latin1').decode(z).includes('a-2.txt'), 'same names stay apart');
console.log('ok bigger tools');
