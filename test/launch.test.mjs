// node --test test/   The launch pieces: stated sizes, shapes a buyer would notice, child ids, render meshes, and a build that is current.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { transformSync } from 'esbuild';
import { make } from '../src/index.js';
import launch from '../src/parts/launch.js';
import { bounds, triangles, cross, dot, sub, len, unit } from '../src/shapes.js';

// id: [width, depth, height] in mm. The first six are the launch catalogue's; the rest are chosen here.
const SIZES = {
  'sofa-round/1800': [1800, 1800, 800], 'floor-lamp-drum/400': [400, 400, 1550], 'shelf/800': [800, 320, 1400], 'chair-fold/460': [460, 500, 810], 'tree-lit/2100': [1000, 1000, 2100], 'light-string/2000': [2000, 60, 160],
  'sofa-curved/2400': [2400, 1100, 800], 'dining-table-round/1200': [1200, 1200, 750], 'table-fold/1830x760': [1830, 760, 740], 'stool/350': [350, 350, 460], 'floor-cushion/600': [600, 600, 160], 'office-chair/650': [650, 650, 1000],
  'monitor/610': [610, 200, 460], 'desk-lamp/450': [180, 450, 500], 'balloons/900': [900, 700, 1900], 'desk-set/work': [1650, 950, 1550],
};
const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 1, `${what}: ${got}, wanted ${want}`);
const points = (solids) => solids.flatMap((s) => triangles(s).flatMap((t) => t.p));

test('each launch piece fills its stated box, centred and on the floor, within 1 mm', () => {
  assert.deepEqual(launch.map((f) => `${f.id}/${Object.keys(f.sizes)[0]}`).sort(), Object.keys(SIZES).sort());
  Object.entries(SIZES).forEach(([id, want]) => {
    const { lo, hi } = bounds(make(id).solids);
    want.forEach((v, i) => near(hi[i] - lo[i], v, `${id} axis ${i}`));
    near((lo[0] + hi[0]) / 2, 0, `${id} centre x`); near((lo[1] + hi[1]) / 2, 0, `${id} centre y`); near(lo[2], 0, `${id} foot`);
  });
});

test('each piece is within its triangle budget and every solid has a named slot', () => {
  Object.keys(SIZES).forEach((id) => {
    const { solids } = make(id), count = solids.reduce((z, s) => z + triangles(s).length, 0);
    assert.ok(count < (id.startsWith('tree') ? 20000 : 12000), `${id}: ${count} triangles`);
    assert.ok(solids.every((s) => s.slot), `${id} has a solid without a slot`);
  });
});

test('the round sofa is a circle seen from above and has a centre back above the seat', () => {
  const { solids } = make('sofa-round/1800'), all = points(solids), reach = new Array(36).fill(0);
  all.forEach(([x, y]) => { const r = Math.hypot(x, y), i = Math.floor(((Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 18)) % 36; assert.ok(r <= 900.5, `a corner ${r} from the centre`); reach[i] = Math.max(reach[i], r); });
  reach.forEach((r, i) => assert.ok(r >= 897, `the rim is only ${r} at ${i * 10} degrees`));
  const back = bounds(solids.filter((s) => s.slot === 'back' || s.slot === 'back-roll')), seat = bounds(solids.filter((s) => s.slot === 'seat'));
  near(back.hi[2], 800, 'back top'); assert.ok(back.hi[2] - seat.hi[2] > 300 && back.hi[0] < 400);
});

test('the folding chair has a back: a panel behind the seat that reaches the full height', () => {
  const { solids } = make('chair-fold/460'), back = bounds(solids.filter((s) => s.slot === 'backrest')), seat = bounds(solids.filter((s) => s.slot === 'seat'));
  assert.ok(back.lo[2] > seat.hi[2] + 150, 'no gap between seat and back'); assert.ok(back.hi[2] > 800, `the back stops at ${back.hi[2]}`); assert.ok(back.lo[1] > 50 && back.size[0] > 350);
});

test('the desk set keeps the ids and bounds of its desk, chair and lamp', () => {
  const set = launch.find((f) => f.id === 'desk-set'), whole = bounds(make('desk-set/work').solids), ids = ['study-table/1200x600', 'chair/450x500', 'floor-lamp-drum/400'];
  assert.deepEqual(set.children.map((c) => c.id), ids);
  assert.deepEqual(make('desk-set/work').needs, ids.map((part) => ({ part, qty: 1 })));
  set.children.forEach((c) => {
    make(c.id).size.forEach((v, i) => near(c.hi[i] - c.lo[i], v, `${c.id} axis ${i}`));
    c.lo.forEach((v, i) => assert.ok(v >= whole.lo[i] - 1 && c.hi[i] <= whole.hi[i] + 1, `${c.id} is outside the set`));
  });
  const [desk, chair] = set.children; assert.equal(chair.turn, 180); assert.ok(chair.at[1] < desk.at[1], 'the chair is not in front of the desk');
});

test('render meshes: unit normals that agree with their faces, and texture coordinates in millimetres', () => {
  launch.forEach((f) => {
    const solids = f.make(Object.values(f.sizes)[0]);
    f.mesh(solids).forEach((m) => {
      const where = `${f.id} ${m.slot}`;
      assert.ok(m.slot && m.colour.startsWith('#'), where);
      assert.equal(m.normals.length, m.positions.length, where); assert.equal(m.uvs.length, m.positions.length / 3 * 2, where);
      assert.ok([...m.positions, ...m.normals, ...m.uvs].every(Number.isFinite), `${where}: a bad number`);
      let solid = 0, mapped = 0;
      for (let t = 0; t < m.positions.length / 9; t++) {
        const [a, b, c] = [0, 1, 2].map((i) => m.positions.slice(t * 9 + i * 3, t * 9 + i * 3 + 3)), face = cross(sub(b, a), sub(c, a));
        if (len(face) < 1e-3) continue;
        [0, 1, 2].forEach((i) => { const n = m.normals.slice(t * 9 + i * 3, t * 9 + i * 3 + 3); assert.ok(Math.abs(len(n) - 1) < 1e-6 && dot(n, unit(face)) > .5, `${where}: a normal points the wrong way`); });
        const [p, q, r] = [0, 1, 2].map((i) => m.uvs.slice(t * 6 + i * 2, t * 6 + i * 2 + 2));
        solid += len(face) / 2; mapped += Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) / 2;
      }
      assert.ok(Math.abs(mapped / solid - 1) < .05, `${where}: texture area is ${(mapped / solid).toFixed(3)} of the surface`);
    });
  });
});

test('launch.ts passes the strict type check and launch.js is built from it', () => {
  const root = new URL('..', import.meta.url), source = readFileSync(new URL('src/parts/launch.ts', root), 'utf8');
  const tsc = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.launch.json'], { cwd: root, encoding: 'utf8' });
  assert.equal(tsc.status, 0, tsc.stdout);
  assert.ok(!/\bany\b(?=\s*[;,)\]>|=])/.test(source), 'launch.ts names the type any');
  assert.equal(readFileSync(new URL('src/parts/launch.js', root), 'utf8'), transformSync(source, { loader: 'ts', sourcefile: 'launch.ts', format: 'esm', target: 'es2022', charset: 'utf8' }).code, 'run npm run build');
});
