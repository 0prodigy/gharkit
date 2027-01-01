// A zip with nothing compressed, which 3MF and USDZ allow. align: where each file's bytes start (USDZ needs 64).
const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export const bytes = (s) => (typeof s === 'string' ? new TextEncoder().encode(s) : s);
export function join(list) { const out = new Uint8Array(list.reduce((z, b) => z + b.length, 0)); let at = 0; list.forEach((b) => { out.set(b, at); at += b.length; }); return out; }
export function zip(files, align = 1) {
  const parts = [], dir = []; let at = 0;
  const push = (b) => { parts.push(b); at += b.length; };
  Object.entries(files).forEach(([name, data]) => {
    const n = bytes(name), d = bytes(data), sum = crc(d), start = at; let pad = (align - ((at + 30 + n.length) % align)) % align; if (pad && pad < 4) pad += align;
    const head = (sig, extra) => { const h = new DataView(new ArrayBuffer(extra ? 46 : 30)), o = extra ? 2 : 0; h.setUint32(0, sig, true); if (extra) h.setUint16(4, 20, true); h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x800, true); h.setUint16(12 + o, 33, true); h.setUint32(14 + o, sum, true); h.setUint32(18 + o, d.length, true); h.setUint32(22 + o, d.length, true); h.setUint16(26 + o, n.length, true); return h; };
    const h = head(0x04034b50, false); h.setUint16(28, pad, true); push(new Uint8Array(h.buffer)); push(n);
    if (pad) { const x = new Uint8Array(pad), v = new DataView(x.buffer); v.setUint16(0, 0x1986, true); v.setUint16(2, pad - 4, true); push(x); }
    push(d); const c = head(0x02014b50, true); c.setUint32(42, start, true); dir.push(new Uint8Array(c.buffer), n);
  });
  const start = at; dir.forEach(push); const e = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length;
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, at - start, true); e.setUint32(16, start, true); push(new Uint8Array(e.buffer));
  return join(parts);
}
