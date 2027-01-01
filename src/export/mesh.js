// The formats made of triangles: GLB, USDZ, OBJ, STL, 3MF and 3D DXF. Curves look smooth where the format carries normals.
import { triangles, dot } from '../shapes.js';
import { MATERIALS } from '../materials.js';
import { zip, bytes, join } from './zip.js';

const CREASE = Math.cos(40 * Math.PI / 180), key = (p) => p.map((v) => Math.round(v * 1e3)).join();
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return +(c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).toFixed(4); });
/** One item as meshes by material: Map(material -> { pos, nor }) with three numbers a corner. */
function byMaterial(item) {
  const out = new Map();
  item.solids.forEach((s) => {
    const tris = triangles(s), round = s.k !== 'prism', near = new Map();
    if (round || s.outline.length > 8) tris.forEach((t) => t.p.forEach((p) => { const k = key(p); if (!near.has(k)) near.set(k, []); const l = near.get(k); if (!l.some((n) => dot(n, t.n) > .99999)) l.push(t.n); }));
    if (!out.has(s.mat)) out.set(s.mat, { pos: [], nor: [] });
    const m = out.get(s.mat);
    tris.forEach((t) => t.p.forEach((p) => { m.pos.push(...p); const l = near.get(key(p)); let n = t.n; if (l) { n = l.filter((q) => dot(q, t.n) >= CREASE).reduce((z, q) => [z[0] + q[0], z[1] + q[1], z[2] + q[2]], [0, 0, 0]); const d = Math.hypot(...n) || 1; n = n.map((v) => v / d); } m.nor.push(...n); }));
  });
  return out;
}

export function glb(items) {
  const chunks = [], views = [], accessors = [], meshes = [], nodes = [], mats = [], index = new Map(); let at = 0;
  const store = (list, bound) => { const f = new Float32Array(list), b = new Uint8Array(f.buffer); views.push({ buffer: 0, byteOffset: at, byteLength: b.length, target: 34962 }); chunks.push(b); at += b.length; const a = { bufferView: views.length - 1, componentType: 5126, count: list.length / 3, type: 'VEC3' }; if (bound) { a.min = [Infinity, Infinity, Infinity]; a.max = [-Infinity, -Infinity, -Infinity]; f.forEach((v, i) => { a.min[i % 3] = Math.min(a.min[i % 3], v); a.max[i % 3] = Math.max(a.max[i % 3], v); }); } accessors.push(a); return accessors.length - 1; };
  const mat = (k) => { if (!index.has(k)) { const m = MATERIALS[k]; index.set(k, mats.length); mats.push({ name: m.n, pbrMetallicRoughness: { baseColorFactor: [...linear(m.colour), m.opacity], metallicFactor: m.metal, roughnessFactor: m.rough }, ...(m.opacity < 1 ? { alphaMode: 'BLEND', doubleSided: true } : {}) }); } return index.get(k); };
  const turn = (l, s) => { const o = new Array(l.length); for (let i = 0; i < l.length; i += 3) { o[i] = l[i] * s; o[i + 1] = l[i + 2] * s; o[i + 2] = -l[i + 1] * s; } return o; }; // z up in millimetres to y up in metres
  items.forEach((it) => { const primitives = [...byMaterial(it)].map(([k, m]) => ({ attributes: { POSITION: store(turn(m.pos, .001), true), NORMAL: store(turn(m.nor, 1)) }, material: mat(k) })); meshes.push({ name: it.n, primitives }); nodes.push({ name: it.n, mesh: meshes.length - 1, extras: { part: it.id || '', ifc: it.ifc || '' } }); });
  const pad = (b, fill) => (b.length % 4 ? join([b, new Uint8Array(4 - b.length % 4).fill(fill)]) : b);
  const json = pad(bytes(JSON.stringify({ asset: { version: '2.0', generator: 'gharkit' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: mats, accessors, bufferViews: views, buffers: [{ byteLength: at }] })), 32), bin = join(chunks);
  const head = new DataView(new ArrayBuffer(20)), mid = new DataView(new ArrayBuffer(8));
  [0x46546c67, 2, 28 + json.length + bin.length, json.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true)); mid.setUint32(0, bin.length, true); mid.setUint32(4, 0x004e4942, true);
  return join([new Uint8Array(head.buffer), json, new Uint8Array(mid.buffer), bin]);
}

const num = (v) => String(+v.toFixed(5)), tuples = (l) => { const o = []; for (let i = 0; i < l.length; i += 3) o.push(`(${num(l[i])}, ${num(l[i + 1])}, ${num(l[i + 2])})`); return o.join(', '); };
export function usdz(items) {
  const used = new Set(items.flatMap((i) => i.solids.map((s) => s.mat)));
  const looks = [...used].map((k) => { const m = MATERIALS[k]; return `        def Material "${k}" {\n            token outputs:surface.connect = </House/Looks/${k}/Surface.outputs:surface>\n            def Shader "Surface" {\n                uniform token info:id = "UsdPreviewSurface"\n                color3f inputs:diffuseColor = (${linear(m.colour).join(', ')})\n                float inputs:metallic = ${m.metal}\n                float inputs:roughness = ${m.rough}\n                float inputs:opacity = ${m.opacity}\n                token outputs:surface\n            }\n        }`; }).join('\n');
  const body = items.map((it, i) => `    def Xform "Item_${i}" {\n        string userProperties:name = ${JSON.stringify(it.n.replace(/[^\x20-\x7e]/g, ''))}\n${[...byMaterial(it)].map(([k, m]) => { const n = m.pos.length / 3; return `        def Mesh "${k}" (prepend apiSchemas = ["MaterialBindingAPI"]) {\n            uniform token subdivisionScheme = "none"\n            float3[] extent = [${extent(m.pos)}]\n            int[] faceVertexCounts = [${new Array(n / 3).fill(3).join(', ')}]\n            int[] faceVertexIndices = [${Array.from({ length: n }, (_, j) => j).join(', ')}]\n            point3f[] points = [${tuples(m.pos.map((v) => v / 1000))}]\n            normal3f[] normals = [${tuples(m.nor)}] (interpolation = "vertex")\n            rel material:binding = </House/Looks/${k}>\n        }`; }).join('\n')}\n    }`).join('\n');
  return zip({ 'house.usda': `#usda 1.0\n(\n    defaultPrim = "House"\n    metersPerUnit = 1\n    upAxis = "Y"\n)\n\ndef Xform "House" {\n    float xformOp:rotateX = -90\n    uniform token[] xformOpOrder = ["xformOp:rotateX"]\n    def Scope "Looks" {\n${looks}\n    }\n${body}\n}\n` }, 64);
}
function extent(p) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v / 1000); hi[i % 3] = Math.max(hi[i % 3], v / 1000); }); return tuples([...lo, ...hi]); }

export function obj(items) {
  const out = ['# gharkit, millimetres, z up', 'mtllib materials.mtl'], used = new Set(), seen = new Map();
  const v = (p) => { const k = key(p); if (!seen.has(k)) { out.push(`v ${p.map(num).join(' ')}`); seen.set(k, seen.size + 1); } return seen.get(k); };
  items.forEach((it, i) => { out.push(`o ${`${it.n} ${i + 1}`.replace(/\s+/g, '_')}`); it.solids.forEach((s) => { used.add(s.mat); const f = triangles(s).map((t) => t.p.map(v)); out.push(`usemtl ${s.mat}`, ...f.map((t) => `f ${t.join(' ')}`)); }); });
  const mtl = [...used].map((k) => { const m = MATERIALS[k], c = [1, 3, 5].map((i) => (parseInt(m.colour.slice(i, i + 2), 16) / 255).toFixed(3)).join(' '); return `newmtl ${k}\nKd ${c}\nd ${m.opacity}\nPr ${m.rough}\nPm ${m.metal}\n`; }).join('\n');
  return zip({ 'house.obj': `${out.join('\n')}\n`, 'materials.mtl': mtl });
}

export function stl(items) {
  const tris = items.flatMap((i) => i.solids.flatMap(triangles)), v = new DataView(new ArrayBuffer(84 + 50 * tris.length));
  v.setUint32(80, tris.length, true);
  tris.forEach((t, i) => [t.n, ...t.p].flat().forEach((x, j) => v.setFloat32(84 + 50 * i + 4 * j, x, true)));
  return new Uint8Array(v.buffer);
}

const xml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function threemf(items) {
  const mats = [...new Set(items.flatMap((i) => i.solids.map((s) => s.mat)))], objects = [], build = []; let id = 2;
  items.forEach((it) => {
    const parts = it.solids.map((s) => { const seen = new Map(), v = [], f = triangles(s).map((t) => t.p.map((p) => { const k = key(p); if (!seen.has(k)) { seen.set(k, v.length); v.push(`<vertex x="${num(p[0])}" y="${num(p[1])}" z="${num(p[2])}"/>`); } return seen.get(k); })).filter(([a, b, c]) => a !== b && b !== c && a !== c); objects.push(`<object id="${id}" type="model" pid="1" pindex="${mats.indexOf(s.mat)}"><mesh><vertices>${v.join('')}</vertices><triangles>${f.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh></object>`); return id++; });
    objects.push(`<object id="${id}" type="model" name="${xml(it.n)}"><components>${parts.map((p) => `<component objectid="${p}"/>`).join('')}</components></object>`); build.push(`<item objectid="${id++}"/>`);
  });
  return zip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
    '3D/3dmodel.model': `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${mats.map((k) => `<base name="${xml(MATERIALS[k].n)}" displaycolor="${MATERIALS[k].colour.toUpperCase()}FF"/>`).join('')}</basematerials>${objects.join('')}</resources><build>${build.join('')}</build></model>`,
  });
}
