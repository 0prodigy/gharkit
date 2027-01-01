// Drawings and lists: 3D DXF, an SVG and a flat DXF with top, front and side views, and the parts as a spreadsheet and JSON.
import { faces, triangles, normal, dot, bounds } from '../shapes.js';
import { MATERIALS } from '../materials.js';

const n4 = (v) => String(+v.toFixed(4)), g = (...pairs) => { const o = []; for (let i = 0; i < pairs.length; i += 2) o.push(pairs[i], pairs[i + 1]); return o.join('\n'); };
const near = (hex) => { const [r, gr, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), set = { 1: [255, 0, 0], 2: [255, 255, 0], 3: [0, 255, 0], 4: [0, 255, 255], 5: [0, 0, 255], 7: [255, 255, 255], 8: [128, 128, 128], 9: [192, 192, 192], 30: [255, 127, 0], 32: [165, 82, 0], 250: [51, 51, 51] }; return Object.entries(set).sort(([, p], [, q]) => (p[0] - r) ** 2 + (p[1] - gr) ** 2 + (p[2] - b) ** 2 - (q[0] - r) ** 2 - (q[1] - gr) ** 2 - (q[2] - b) ** 2)[0][0]; };
const sheet = (layers, body) => `${[g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC'), g(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, layers.length), ...layers.map(([n, c]) => g(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS')), g(0, 'ENDTAB', 0, 'ENDSEC'), g(0, 'SECTION', 2, 'ENTITIES'), ...body, g(0, 'ENDSEC', 0, 'EOF')].join('\n')}\n`;
const layerOf = (it, s) => `${(it.ifc || 'PART').replace(/^Ifc/, '')}_${s.mat}`.toUpperCase().slice(0, 31);

export function dxf(items) {
  const layers = new Map(), body = [];
  items.forEach((it) => it.solids.forEach((s) => { const l = layerOf(it, s); layers.set(l, near(MATERIALS[s.mat].colour)); triangles(s).forEach(({ p: [a, b, c] }) => body.push(g(0, '3DFACE', 8, l, ...[a, b, c, c].flatMap((p, i) => p.flatMap((v, j) => [10 * (j + 1) + i, n4(v)]))))); }));
  return sheet([...layers], body);
}

// The edges a person would draw: where two faces meet at an angle, not the facets of a curve.
function edges(solid) {
  const seen = new Map(), k = (p) => p.map((v) => Math.round(v * 100)).join();
  faces(solid).forEach((f) => { const n = normal(f.outer); [f.outer, ...f.holes].forEach((loop) => loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], [p, q] = [k(a), k(b)], id = p < q ? `${p}|${q}` : `${q}|${p}`; if (!seen.has(id)) seen.set(id, { a, b, n: [] }); seen.get(id).n.push(n); })); });
  return [...seen.values()].map((e) => ({ ...e, sharp: e.n.length !== 2 || dot(e.n[0], e.n[1]) < .9 }));
}
const VIEWS = [['Top', (p) => [p[0], p[1]], [0, 0, 1]], ['Front', (p) => [p[0], p[2]], [0, -1, 0]], ['Right side', (p) => [p[1], p[2]], [1, 0, 0]]];
function views(items) {
  const solids = items.flatMap((i) => i.solids), box = bounds(solids), all = solids.flatMap(edges), gap = Math.max(...box.size) * .18 + 10, out = []; let x = 0;
  VIEWS.forEach(([name, flat, look]) => {
    const lo = flat(box.lo), hi = flat(box.hi), w = hi[0] - lo[0], h = hi[1] - lo[1], seen = new Set(), lines = [];
    all.forEach(({ a, b, n, sharp }) => { // sharp edges, and the outline of a curve: where one face looks at us and the next does not
      if (!sharp && (dot(n[0], look) > 1e-6) === (dot(n[1], look) > 1e-6)) return;
      const [p, q] = [flat(a), flat(b)].map(([u, v]) => [u - lo[0] + x, v - lo[1]]); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .01) return;
      const id = [p, q].map((s) => s.map((v) => v.toFixed(1)).join()).sort().join('|'); if (!seen.has(id)) { seen.add(id); lines.push([p, q]); }
    });
    out.push({ name, x, w, h, lines }); x += w + gap;
  });
  return { list: out, width: x - gap, gap };
}
const mm = (v) => `${Math.round(v * 10) / 10}`;
export function svg(items, title) {
  const { list, width, gap } = views(items), H = Math.max(...list.map((v) => v.h)), t = Math.max(width, H) / 60, m = gap * .8, esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const body = list.map((v) => `<g><path d="${v.lines.map(([p, q]) => `M${n4(p[0])} ${n4(H - p[1])}L${n4(q[0])} ${n4(H - q[1])}`).join('')}" fill="none" stroke="#1d2427" stroke-width="${n4(t / 12)}"/><text x="${n4(v.x + v.w / 2)}" y="${n4(H + t * 2.2)}" font-size="${n4(t)}" text-anchor="middle">${mm(v.w)}</text><text transform="translate(${n4(v.x - t * .8)} ${n4(H - v.h / 2)}) rotate(-90)" font-size="${n4(t)}" text-anchor="middle">${mm(v.h)}</text><text x="${n4(v.x + v.w / 2)}" y="${n4(H + t * 3.8)}" font-size="${n4(t)}" text-anchor="middle" font-weight="700">${v.name}</text></g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n4(-m)} ${n4(-t * 3)} ${n4(width + 2 * m)} ${n4(H + t * 8)}" font-family="system-ui, sans-serif"><title>${esc(title)}</title><text x="0" y="${n4(-t * 1.2)}" font-size="${n4(t * 1.2)}" font-weight="700">${esc(title)}, mm</text>${body}</svg>\n`;
}
export function dxfViews(items) {
  const { list } = views(items), body = [];
  list.forEach((v) => { v.lines.forEach(([p, q]) => body.push(g(0, 'LINE', 8, 'PART', 10, n4(p[0]), 20, n4(p[1]), 30, 0, 11, n4(q[0]), 21, n4(q[1]), 31, 0))); const t = Math.max(v.w, v.h) / 30; body.push(g(0, 'TEXT', 8, 'TEXT', 10, n4(v.x), 20, n4(-t * 2), 30, 0, 40, n4(t), 1, `${v.name}  ${mm(v.w)} x ${mm(v.h)}`)); });
  return sheet([['PART', 7], ['TEXT', 3]], body);
}

const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
/** Same parts counted together. */
export function schedule(items) {
  const rows = new Map();
  items.forEach((i) => { const k = `${i.id}|${i.n}|${(i.size || []).join()}`; if (!rows.has(k)) rows.set(k, { part: i.id || '', name: i.n, qty: 0, size: i.size || [], massKg: i.massKg || 0, source: i.source?.std || '' }); rows.get(k).qty++; });
  return [...rows.values()];
}
export const csv = (items) => `\ufeff${[['Part', 'Name', 'Quantity', 'Length mm', 'Width mm', 'Height mm', 'Mass each kg', 'Where the size comes from'], ...schedule(items).map((r) => [r.part, r.name, r.qty, ...[0, 1, 2].map((i) => r.size[i] ?? ''), Math.round(r.massKg * 1000) / 1000, r.source])].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
export const json = (items) => `${JSON.stringify({ made: 'gharkit', units: 'mm', up: 'z', materials: Object.fromEntries([...new Set(items.flatMap((i) => i.solids.map((s) => s.mat)))].map((k) => [k, MATERIALS[k]])), items: items.map((i) => ({ id: i.id, n: i.n, ifc: i.ifc, size: i.size, massKg: i.massKg, source: i.source, needs: i.needs, solids: i.solids })) })}\n`;
