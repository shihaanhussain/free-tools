// A zip file with no squeezing, for "Save all". Pictures are already small, so squeezing them again gains nothing.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files) {
  const parts = [], list = [], used = new Set(); let at = 0;
  for (const f of files) {
    const [, stem, end = ''] = f.name.match(/^(.*?)(\.[^.]*)?$/s); let name = f.name; for (let i = 2; used.has(name); i++) name = `${stem}-${i}${end}`; used.add(name);
    const n = new TextEncoder().encode(name), head = new DataView(new ArrayBuffer(26)); head.setUint16(0, 20, true); head.setUint16(2, 0x800, true); head.setUint16(8, 0x5021, true); head.setUint32(10, crc(f.data), true); head.setUint32(14, f.data.length, true); head.setUint32(18, f.data.length, true); head.setUint16(22, n.length, true);
    parts.push(Uint8Array.of(80, 75, 3, 4), head.buffer, n, f.data);
    list.push(Uint8Array.of(80, 75, 1, 2, 20, 0), head.buffer, new Uint8Array(6), new Uint8Array(4), Uint32Array.of(at), n); at += 30 + n.length + f.data.length;
  }
  const len = list.reduce((s, p) => s + p.byteLength, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, len, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...list, end.buffer], { type: 'application/zip' });
}
