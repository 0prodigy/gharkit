// node --test test/   Every part is a closed solid of the right size and mass, and every format holds the same part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAMILIES, list, make, search, takeoff, write, FORMATS, houseParts } from '../src/index.js';
import { outlines } from '../src/house.js';
import { faces, meshVolume, volume, normal, dot, sub } from '../src/shapes.js';

const key = (p) => p.map((v) => Math.round(v * 1e4)).join();
test('every listed part is made of closed solids facing outward', () => {
  list().forEach(({ id }) => make(id).solids.forEach((s, i) => {
    const seen = new Map(); faces(s).forEach((f) => { const n = normal(f.outer); f.outer.forEach((p) => assert.ok(Math.abs(dot(sub(p, f.outer[0]), n)) < .02, `${id} ${i}: a face is not flat`)); [f.outer, ...f.holes].forEach((l) => l.forEach((a, j) => { const [p, q] = [key(a), key(l[(j + 1) % l.length])]; if (p !== q) seen.set(`${p}|${q}`, (seen.get(`${p}|${q}`) || 0) + 1); })); });
    seen.forEach((n, k) => { const [p, q] = k.split('|'); assert.equal(seen.get(`${q}|${p}`), n, `${id}, solid ${i} (${s.k}, ${s.mat}): an open or doubled edge`); });
    const m = meshVolume(s), v = volume(s); assert.ok(m > 0 && Math.abs(m - v) / v < (s.k === 'prism' ? 1e-6 : .06), `${id} ${i} ${s.k}: mesh ${m}, true ${v}`);
  }));
});
test('mass agrees with the tables of the standards', () => {
  [[6, .222], [8, .395], [10, .617], [12, .888], [16, 1.58], [20, 2.47], [25, 3.85], [32, 6.31]].forEach(([d, kg]) => { const got = make(`tmt-bar/${d}x12000`).massKg / 12; assert.ok(Math.abs(got - kg) / kg < .01, `${d} mm bar: ${got}`); });
  FAMILIES.filter((f) => /^steel-(beam|channel)$/.test(f.id)).forEach((f) => Object.entries(f.sizes).forEach(([s, p]) => { const got = make(`${f.id}/${s}`).massKg / 6; assert.ok(Math.abs(got - p.kgm) / p.kgm < .035, `${s}: ${got.toFixed(2)} kg/m, the table says ${p.kgm}`); }));
});
test('sizes: the outside of a part is what its name says', () => {
  assert.deepEqual(make('brick/190x90x90').size, [190, 90, 90]); assert.deepEqual(make('door/900x2100').size.filter((_, i) => i !== 1), [900, 2100]); assert.equal(make('hex-bolt/M12x80').size[2], 87.5);
  // hooks, sockets and brackets reach past the named size; everything else stays inside it and stands on its own centre
  const reach = new Set(['paint-bucket', 'mortise-lock', 'stirrup', 'butt-hinge', 'tower-bolt', 'lever-handle', 'curtain', 'geyser', 'db-box', 'l-bracket', 'steel-beam', 'steel-channel', 'steel-angle', 'steel-tube', 'tmt-bar', 'pvc-pipe', 'conduit', 'threaded-rod', 'hex-bolt', 'wood-screw', 'drywall-screw', 'wire-nail', 'wall-plug', 'anchor-bolt', 'rcc-column', 'switch-box', 'socket', 'chimney']);
  FAMILIES.filter((f) => !reach.has(f.id)).forEach((f) => Object.entries(f.sizes).forEach(([s, p]) => { const g = make(`${f.id}/${s}`), mid = [0, 1].map((i) => (g.box.lo[i] + g.box.hi[i]) / 2); [p.l, p.w, p.h].forEach((v, i) => { if (v) assert.ok((g.size[i] - v <= 32 && g.size[i] >= v * .8) || (f.id === 'wash-basin' && i === 2) || (f.id === 'railing' && i < 2), `${f.id}/${s}: ${g.size} against ${[p.l, p.w, p.h]}`); }); if (p.l) assert.ok(Math.abs(mid[0]) <= 26, `${f.id}/${s} is off centre by ${mid[0]}`); }));
  const m = make('mcb/1P').box; assert.ok(m.lo[0] > -9 && m.hi[0] < 9);
});
test('every part is built only from parts that exist, and a door comes down to its screws', () => {
  list().forEach(({ id }) => takeoff([make(id)]));
  const t = Object.fromEntries(takeoff([make('door/900x2100')]).map((x) => [x.part, x.qty])); assert.equal(t['butt-hinge/100'], 3); assert.equal(t['wood-screw/4x30'], 24);
});
test('own sizes work, wrong ones are refused in plain words, and a changed standard part says so', () => {
  assert.equal(make('door', { l: 820 }).size[0], 820); assert.equal(make('brick/190x90x90', { l: 200 }).source.sure, 'custom');
  assert.throws(() => make('dor'), /no part called/); assert.throws(() => make('door', { l: -5 }), /must be a number/);
  [['sliding-window', { l: 1, h: 1 }], ['stair', { l: 100 }], ['pvc-pipe', { d: 1000 }], ['butt-hinge', { t: .001 }], ['wc', { l: 10, w: 10, h: 10 }], ['water-tank', { d: 300 }], ['door', { l: 100 }], ['stair', { h: 50000 }]].forEach(([id, own]) => assert.throws(() => make(id, own), RangeError, `${id} ${JSON.stringify(own)}`));
  FAMILIES.forEach((f) => Object.entries(make(f.id).params).filter(([, v]) => typeof v === 'number' && v > 0).forEach(([k, v]) => [.5, .7, 1.5, 2].forEach((x) => { try { const p = make(f.id, { [k]: v * x }); p.solids.forEach((s) => assert.ok(meshVolume(s) > 0 && Number.isFinite(p.massKg), `${f.id} ${k} ${v * x}`)); } catch (e) { assert.ok(e instanceof RangeError, `${f.id} ${k}: ${e.message}`); } })));
  assert.match(make('stair', { l: 2042, w: 2804, h: 3173 }).warn, /198 mm/); assert.equal(make('stair').warn, ''); assert.throws(() => make('door', { wide: 5 }), /has no size called/);
  assert.ok(search('bolt m12').length >= 5); assert.equal(search('zzz').length, 0);
});
test('every part has a source, and nothing without a published table is called standard', () => { FAMILIES.forEach((f) => { assert.ok(f.src.std && ['standard', 'typical', 'example'].includes(f.src.sure), f.id); if (f.src.sure === 'standard') assert.ok(f.src.url, f.id); }); });
test('every format is written for every family, and the same input gives the same file', () => {
  const when = '2026-12-27T00:00:00';
  FAMILIES.forEach((f) => { const p = [make(f.id)]; Object.keys(FORMATS).forEach((k) => { const a = write(k, p, { when }); assert.ok(a.bytes.length > 60, `${f.id} ${k}`); if (/^(ifc|step|svg|dxf|csv|json)/.test(k)) assert.ok(!/NaN|undefined|Infinity/.test(new TextDecoder().decode(a.bytes)), `${f.id} ${k} holds a bad number`); }); });
  assert.deepEqual(write('ifc', [make('door')], { when }).bytes, write('ifc', [make('door')], { when }).bytes);
  assert.throws(() => write('rvt', [make('door')]), /no format/);
});

test('a house from a plan: every opening is filled, nothing is a plain block, and rooms, walls and slabs are there', () => {
  const plan = JSON.parse(readFileSync(new URL('house.json', import.meta.url), 'utf8')), parts = houseParts(plan), count = (k) => parts.filter((p) => p.ifc === k).length, walls = parts.filter((p) => p.ifc === 'IfcWall');
  const keys = new Set(parts.map((p) => p.key)); assert.ok(parts.every((p) => p.massKg < 700 || /slab|wall|column|stair/i.test(p.n)), 'something light is far too heavy'); assert.equal(keys.size, parts.length, 'two things share a key');
  walls.forEach((w) => w.openings.forEach((o) => assert.ok(keys.has(o.fill), `${w.key} has an empty opening`)));
  assert.equal(parts.filter((p) => /plain block/.test(p.note || '')).length, 0); assert.equal(count('IfcSlab'), 3); assert.equal(count('IfcStair'), 2); assert.equal(count('IfcSpace'), plan.floors.flatMap((f) => f.rooms).length);
  assert.ok(parts.filter((p) => p.ifc === 'IfcSlab' && !/Ground/.test(p.n)).every((p) => p.solids[0].holes.length === 1), 'a slab over a stair has no hole');
  parts.filter((p) => p.family === 'kitchen-sink').forEach((k) => { const top = k.solids[0].m[11] + 3, c = parts.find((b) => b.family === 'base-cabinet' && b.storey.n === k.storey.n && b.params.sink); assert.ok(c, 'no hole in the counter for the sink'); assert.ok(Math.abs(top - c.storey.z - c.params.h - 3) < 2, `rim at ${top - c.storey.z}`); });
  const ops = plan.floors.flatMap((f) => f.walls.flatMap((w) => w.op.filter(([k]) => k !== 'gap'))).length; assert.equal(count('IfcDoor') + count('IfcWindow'), ops);
  const floorArea = parts.filter((p) => p.type === 'FLOORING').reduce((z, p) => z + p.solids.reduce((y, s) => y + meshVolume(s), 0) / 10, 0) / 92903.04, H = plan.floors.flatMap((f) => f.rooms.flatMap((r) => r.r)).reduce((z, q) => z + (q[2] - q[0]) * (q[3] - q[1]), 0); assert.ok(floorArea < H && floorArea > H * .85, `${floorArea} sq ft of floor in ${H}`);
  assert.ok(takeoff(parts).find((x) => x.part === 'butt-hinge/100').qty >= 3 * parts.filter((p) => p.family === 'door').length);
});
test('joined outlines keep their holes', () => { const [o] = outlines([[0, 0, 30, 10], [0, 10, 10, 20], [20, 10, 30, 20], [0, 20, 30, 30]]); assert.equal(o.outer.length, 4); assert.equal(o.holes.length, 1); assert.equal(outlines([[0, 0, 1, 1], [5, 5, 6, 6]]).length, 2); assert.equal(outlines([[0, 0, 1, 1], [1, 1, 2, 2]]).length, 2); });
