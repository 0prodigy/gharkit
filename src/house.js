// A whole house from a plan file (feet, y down the page): walls with openings, doors and windows from the
// catalogue, slabs, floor finish, stairs, columns, railings and furniture, each on its floor.
import { prism, put, spin, shift, box, rect, area2, bounds, volume, mul, ID } from './shapes.js';
import { MATERIALS } from './materials.js';
import { make } from './index.js';

const FT = 304.8, SLAB = 125, DOOR = 7, SPAN = { door: [0, DOOR], main: [0, DOOR], slide: [0, DOOR], win: [3, DOOR], vent: [5, DOOR] };
const FILL = { door: 'door/900x2100', main: 'door/1050x2100', slide: 'sliding-door/1800x2100', win: 'sliding-window/1500x1200', vent: 'ventilator/600x450' };
// The plan's furniture as catalogue parts: [part, which sizes the plan sets]
const PIECE = { bed: 'bed/queen-1600x2050', bed1: 'bed/single-1000x2000', side: 'side-table', ward: 'wardrobe/1800x2100', loft: 'wall-cabinet/900', dresser: 'dressing-table', desk: 'study-table', chair: 'chair', sofa: 'sofa/3-seat', sofaL: 'sofa/3-seat', arm: 'sofa/1-seat', tableC: 'coffee-table', tv: 'tv-unit', tvpanel: 'tv-panel', dining: 'dining-table/1500x900', shelf: 'bookshelf', shoe: 'shoe-cabinet', mandir: 'puja-unit', partition: 'partition', chairs: 'balcony-set', rug: 'rug', plant: 'plant', picture: 'wall-picture', curtain: 'curtain', base: 'base-cabinet/1200', over: 'wall-cabinet/900', tall: 'wardrobe/1200x2100', hob: 'hob', chimney: 'chimney', fridge: 'fridge', washer: 'washing-machine', wc: 'wc', basin: 'wash-basin/550x400', mirror: 'wall-mirror', glass: 'shower-glass', ac: 'split-ac', pendant: 'pendant-light', sconce: 'wall-light', floorlamp: 'floor-lamp' };
// Bought at one size, whatever the plan says: [part, how far above the plan's height it hangs]
const FIXED = { fan: ['ceiling-fan/1200', 0], lamp: ['surface-light/300', 0], spot: ['downlight/6W', 0], shower: ['shower-head/200', 2000], geyser: ['geyser/15', 0], sink: ['kitchen-sink/600x450', 0], switch: ['switch-plate/6M', 50], socket: ['socket', 50] };

const over = (b, q) => { const a = (b.rot || 0) * Math.PI / 180, dx = q.x - b.x, dy = q.y - b.y; return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < b.l / 2 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < b.w / 2; }; // q stands within b, in plan
const item = (n, ifc, solids, more = {}) => { const b = bounds(solids); return { id: '', n, ifc, solids, size: b.size.map((v) => Math.round(v * 10) / 10), massKg: solids.reduce((z, s) => z + volume(s) * 1e-9 * MATERIALS[s.mat].density, 0), needs: [], ...more }; };
const placed = (p, ms, more) => ({ ...p, base: p.solids, m: ms.reduce((z, m) => mul(m, z), ID), solids: p.solids.map((s) => put(s, ...ms)), ...more }); // base and m: the part in its own frame, and where it stands

/** The outline of rectangles joined together, less the cuts: [{ outer, holes }], for slabs that cover several rooms. */
export function outlines(rects, cuts = []) {
  const near = (list) => [...new Set(list.map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b), all = [...rects, ...cuts], xs = near(all.flatMap((r) => [r[0], r[2]])), ys = near(all.flatMap((r) => [r[1], r[3]]));
  const cut = (x, y) => cuts.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
  const full = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 && !cut((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2) && rects.some((r) => (xs[i] + xs[i + 1]) / 2 > r[0] && (xs[i] + xs[i + 1]) / 2 < r[2] && (ys[j] + ys[j + 1]) / 2 > r[1] && (ys[j] + ys[j + 1]) / 2 < r[3]);
  const next = new Map(), go = (a, b) => { const k = a.join(); if (!next.has(k)) next.set(k, []); next.get(k).push(b); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) if (full(i, j)) { if (!full(i, j - 1)) go([i, j], [i + 1, j]); if (!full(i + 1, j)) go([i + 1, j], [i + 1, j + 1]); if (!full(i, j + 1)) go([i + 1, j + 1], [i, j + 1]); if (!full(i - 1, j)) go([i, j + 1], [i, j]); }
  const loops = [];
  while (next.size) {
    const start = [...next.keys()][0], loop = []; let at = start.split(',').map(Number), was = null;
    do { const k = at.join(), outs = next.get(k); let pick = 0; if (outs.length > 1 && was) pick = Math.max(0, outs.findIndex((o) => (at[0] - was[0]) * (o[1] - at[1]) - (at[1] - was[1]) * (o[0] - at[0]) > 0)); // at a corner two blocks share, keep to our own block
      const [to] = outs.splice(pick, 1); if (!outs.length) next.delete(k); loop.push(at); was = at; at = to; } while (at.join() !== start);
    loops.push(loop.filter((p, i) => { const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1])); }).map(([i, j]) => [xs[i], ys[j]]));
  }
  const outer = loops.filter((l) => area2(l) > 0).map((l) => ({ outer: l, holes: [] })), has = (l, [x, y]) => { let c = false; l.forEach(([a, b], i) => { const [u, v] = l[(i + 1) % l.length]; if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) c = !c; }); return c; };
  loops.filter((l) => area2(l) < 0).forEach((l) => { const p = [(l[0][0] + l[1][0]) / 2 + .01 * Math.sign(l[1][1] - l[0][1]), (l[0][1] + l[1][1]) / 2 - .01 * Math.sign(l[1][0] - l[0][0])]; (outer.find((o) => has(o.outer, p)) || outer[0]).holes.push(l); });
  return outer;
}

// Where a wall really starts and stops, so two walls meet at a corner without sharing it.
function trim(w, walls, t) {
  const end = (e, dir) => { const q = walls.find((o) => o.d !== w.d && Math.abs(o.c - e) < .1 && w.c > o.a - .1 && w.c < o.b + .1); if (!q) return e; const through = w.c > q.a + .1 && w.c < q.b - .1; return through || w.d === 'v' ? e - dir * t / 2 : e + dir * t / 2; };
  return [end(w.a, -1), end(w.b, 1)];
}

/** plan: { w, d, t, floors, ceilingFt? }. o: { furniture: true, roof: true, pieces }. pieces: usual sizes by kind, { bed: { l, w, h, up } },
 * for a plan that only stores what differs. Returns parts ready for write(). */
export function houseParts(given, o = {}) {
  const plan = o.pieces ? { ...given, floors: given.floors.map((f) => ({ ...f, items: f.items.map((i) => { const { l, w, h, up } = o.pieces[i.k] || {}; return { l, w, h, up, ...i }; }) })) } : given;
  const H = (plan.ceilingFt || 10) * FT, rise = H + SLAB, t = plan.t * FT, out = [], X = (x) => x * FT, Y = (y) => (plan.d - y) * FT;
  plan.floors.forEach((f, fi) => {
    const z = fi * rise, storey = { n: f.name || `Floor ${fi + 1}`, z }, add = (p) => out.push({ ...p, storey }), rooms = f.rooms.flatMap((r) => r.r);
    // slab under this floor, and the roof slab over the last one
    const grown = rooms.map(([a, b, c, d]) => [X(a) - t / 2, Y(d) - t / 2, X(c) + t / 2, Y(b) + t / 2]), stairs = (g) => (g?.items || []).filter((i) => i.k === 'stairs');
    const well = (i) => { const l = i.l * FT, w = i.w * FT, turn = Math.abs((i.rot || 0) % 180) === 90, [p, q] = turn ? [w, l] : [l, w]; return [X(i.x) - p / 2, Y(i.y) - q / 2, X(i.x) + p / 2, Y(i.y) + q / 2]; }; // the stair comes up through the slab
    const slab = (name, at, key, wells) => outlines(grown, wells).forEach((c, i) => add(item(name, 'IfcSlab', [put(prism(c.outer, SLAB, 'concrete', c.holes), shift(0, 0, at))], { type: key === 'roof' ? 'ROOF' : 'FLOOR', key: `${fi} ${key} ${i}` })));
    slab(fi ? 'Floor slab' : 'Ground slab', z - SLAB, 'slab', fi ? stairs(plan.floors[fi - 1]).map(well) : []);
    if (o.roof !== false && fi === plan.floors.length - 1) slab('Roof slab', z + H, 'roof', stairs(f).map(well));
    f.rooms.forEach((r) => outlines(r.r.map(([a, b, c, d]) => [X(a), Y(d), X(c), Y(b)])).forEach((c, i) => { const inset = shrink(c.outer, t / 2); if (inset) add({ ...item(r.n, 'IfcSpace', [put(prism(inset, H, 'glass'), shift(0, 0, z))]), key: `${fi} space ${r.id} ${i}`, only: 'ifc', massKg: 0, outside: r.t === 'balcony' }); })); // rooms as rooms, in the building file only
    f.rooms.forEach((r) => outlines(r.r.map(([a, b, c, d]) => [X(a), Y(d), X(c), Y(b)])).forEach((c, i) => { const inset = shrink(c.outer, t / 2); if (inset) add(item(`Floor of ${r.n}`, 'IfcCovering', [put(prism(inset, 10, r.t === 'bath' ? 'ceramic' : r.t === 'balcony' ? 'kota' : 'tile'), shift(0, 0, z))], { type: 'FLOORING', key: `${fi} floor ${r.id} ${i}` })); }));
    f.walls.forEach((w, wi) => {
      if (w.op.length === 1 && w.op[0][0] === 'gap' && w.op[0][2] - w.op[0][1] >= w.b - w.a - .1) return; // only a line between two zones
      const [a, b] = trim(w, f.walls, plan.t), L = (b - a) * FT; if (L < 1) return;
      const gaps = w.op.filter(([k]) => k === 'gap').map(([, p, q]) => [Math.max(a, p), Math.min(b, q)]).filter(([p, q]) => q > p).sort((p, q) => p[0] - q[0]), runs = []; let at = a;
      gaps.forEach(([p, q]) => { if (p - at > .05) runs.push([at, p]); at = Math.max(at, q); }); if (b - at > .05) runs.push([at, b]);
      runs.forEach(([p, q], ri) => {
        const l = (q - p) * FT, stand = (s) => put(s, spin('x', 90), shift(0, t / 2, 0), ...(w.d === 'h' ? [shift(X(p), Y(w.c), z)] : [spin('z', -90), shift(X(w.c), Y(p), z)])); // outline: along the wall, up
        const ops = w.op.filter(([k, u, v]) => SPAN[k] && Math.max(u, p) < Math.min(v, q) - .3).map(([k, u, v], oi) => ({ k, u: (Math.max(u, p) - p) * FT, v: (Math.min(v, q) - p) * FT, lo: SPAN[k][0] * FT, hi: Math.min(SPAN[k][1] * FT, H - 50), key: `${fi} wall ${wi} ${ri} fill ${oi}` })).sort((x, y) => x.u - y.u);
        const line = [[0, 0]]; ops.filter((x) => x.lo === 0).forEach((x) => { const u = Math.max(x.u, .5), v = Math.min(x.v, l - .5); line.push([u, 0], [u, x.hi], [v, x.hi], [v, 0]); }); line.push([l, 0], [l, H], [0, H]);
        const windows = ops.filter((x) => x.lo > 0).map((x) => [[Math.max(x.u, .5), x.lo], [Math.min(x.v, l - .5), x.lo], [Math.min(x.v, l - .5), x.hi], [Math.max(x.u, .5), x.hi]]);
        const mat = 'plaster', mid = (p + q) / 2, outer = [-1, 1].some((k) => { const [x, y] = w.d === 'h' ? [mid, w.c + k * (plan.t / 2 + .3)] : [w.c + k * (plan.t / 2 + .3), mid]; const r = f.rooms.find((v) => v.r.some((e) => x > e[0] && x < e[2] && y > e[1] && y < e[3])); return !r || r.t === 'balcony'; }), hole = (x) => { const s = prism([[x.u, x.lo], [x.v, x.lo], [x.v, x.hi], [x.u, x.hi]], t + 100, mat); return stand(put(s, shift(0, 0, -50))); };
        add(item(`${outer ? 'Outside' : 'Inside'} wall, ${Math.round(t)} mm`, 'IfcWall', [stand(prism(line, t, mat, windows))], { type: 'STANDARD', outside: outer, wall: { l, h: H, t }, key: `${fi} wall ${wi} ${ri}`, whole: [stand(prism([[0, 0], [l, 0], [l, H], [0, H]], t, mat))], openings: ops.map((x) => ({ solid: hole(x), fill: x.key })) }));
        ops.forEach((x) => { const wide = x.v - x.u - 4, tall = x.hi - x.lo - 4, mid = (x.u + x.v) / 2, kind = wide < 700 && x.k === 'win' ? 'casement-window/600x1200' : wide > 1300 && x.lo === 0 ? FILL.slide : FILL[x.k], made = make(kind, { l: Math.round(wide), h: Math.round(tall), ...(kind.startsWith('door') ? { t: Math.round(t) } : {}) }, { free: true });
          add(placed(made, [shift(mid, 0, x.lo + 2), ...(w.d === 'h' ? [shift(X(p), Y(w.c), z)] : [spin('z', -90), shift(X(w.c), Y(p), z)])], { key: x.key, outside: outer })); });
      });
    });
    (f.rails || []).forEach((w, i) => { const parts = w.op.length ? [] : [[w.a, w.b]]; if (w.op.length) { let at = w.a; [...w.op].sort((p, q) => p[1] - q[1]).forEach(([, p, q]) => { if (p - at > .3) parts.push([at, p]); at = q; }); if (w.b - at > .3) parts.push([at, w.b]); } parts.forEach(([p, q], k) => { const m = (p + q) / 2; add(placed(make('railing/1000x1000', { l: Math.round((q - p) * FT) }), [...(w.d === 'v' ? [spin('z', 90)] : []), shift(w.d === 'h' ? X(m) : X(w.c), w.d === 'h' ? Y(w.c) : Y(m), z)], { key: `${fi} rail ${i} ${k}` })); }); });
    f.items.forEach((i) => {
      const l = Math.round((i.l || 0) * FT), w = Math.round((i.w || 0) * FT), h = Math.round((i.h || 0) * FT), key = `${fi} item ${i.id}`, spot = [spin('z', -(i.rot || 0)), shift(X(i.x), Y(i.y), z + (i.up || 0) * FT)];
      if (i.k === 'column') return add(item('Concrete column', 'IfcColumn', [put(box(l || 300, w || 300, H, 'concrete'), ...spot)], { type: 'COLUMN', key }));
      if (i.k === 'stairs') { if (fi < plan.floors.length - 1 || o.roof !== false) add(placed(make('stair', { l, w, h: Math.round(rise), flip: i.flip ? 1 : 0 }, { free: true }), spot, { key })); return; }
      if (o.furniture === false) return;
      const counter = i.k === 'sink' ? f.items.find((b) => b.k === 'base' && over(b, i)) : null; // a sink hangs in its counter, rim on the stone
      if (counter) return add(placed(make(FIXED.sink[0]), [spin('z', -(i.rot || 0)), shift(X(i.x), Y(i.y), z + counter.h * FT + 3 - 200)], { key }));
      if (FIXED[i.k]) return add(placed(make(FIXED[i.k][0]), [shift(0, 0, FIXED[i.k][1]), ...spot], { key }));
      if (PIECE[i.k]) {
        const p = make(PIECE[i.k]), own = { l, w, h }, fit = Object.fromEntries(['l', 'w', 'h'].filter((k) => k in p.params && own[k]).map((k) => [k, own[k]])), sink = i.k === 'base' && f.items.find((q) => q.k === 'sink' && over(i, q));
        if (sink) { const a = (i.rot || 0) * Math.PI / 180, dx = (sink.x - i.x) * FT, dy = (sink.y - i.y) * FT; fit.sink = { x: dx * Math.cos(a) + dy * Math.sin(a), y: -(-dx * Math.sin(a) + dy * Math.cos(a)), l: 538, w: 368 }; if (Math.abs(fit.sink.x) + 280 > l / 2 || Math.abs(fit.sink.y) + 195 > w / 2) delete fit.sink; }
        try { return add(placed(make(PIECE[i.k], fit, { free: true }), spot, { key })); } catch { /* a size the part cannot take: a plain block below */ }
      }
      if (l && w && h) add(item(i.k, 'IfcFurniture', [put(box(l, w, h, 'white'), ...spot)], { key, note: 'Not in the catalogue at this size: drawn as a plain block' }));
    });
  });
  return out;
}

// A right-angled outline moved in by d on every side; null when nothing is left.
function shrink(p, d) {
  const n = p.length, off = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l * d, (b[0] - a[0]) / l * d]; });
  const q = p.map((a, i) => { const o = off[i], w = off[(i + n - 1) % n]; return [a[0] + o[0] + w[0], a[1] + o[1] + w[1]]; });
  return area2(q) > 1000 && q.every((a, i) => { const b = q[(i + 1) % n], c = p[i], e = p[(i + 1) % n]; return (b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) > 0; }) ? q : null;
}
