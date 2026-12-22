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
