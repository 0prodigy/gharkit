// Solids made three ways: a flat outline pushed straight (prism), a profile turned round an axis (lathe), a disk run
// along a path (tube). Every file format is written from the same faces, so they cannot disagree. Millimetres, z up.
import earcut from 'earcut';

export const SEG = 32; // sides of a circle in the formats that have no true curves

// ---- placing: a 3 x 4 matrix as [xx, xy, xz, x, yx, yy, yz, y, zx, zy, zz, z] ----
export const ID = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
export const mul = (a, b) => [0, 4, 8].flatMap((r) => [0, 1, 2, 3].map((c) => a[r] * b[c] + a[r + 1] * b[c + 4] + a[r + 2] * b[c + 8] + (c === 3 ? a[r + 3] : 0)));
export const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
export const shift = (x = 0, y = 0, z = 0) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const quarter = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] }; // exact at right angles
export function spin(axis, deg) {
  const d = ((deg % 360) + 360) % 360, [c, s] = quarter[d] || [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)];
  return axis === 'x' ? [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0] : axis === 'y' ? [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0] : [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0];
}
/** The same solid, moved after whatever was done to it before. */
export const put = (solid, ...ms) => ({ ...solid, m: ms.reduce((z, m) => mul(m, z), solid.m || ID) });
export const at = (solid, x, y, z) => put(solid, shift(x, y, z));

// ---- outlines ----
export const rect = (l, w, cx = 0, cy = 0) => [[cx - l / 2, cy - w / 2], [cx + l / 2, cy - w / 2], [cx + l / 2, cy + w / 2], [cx - l / 2, cy + w / 2]];
export const circle = (d, cx = 0, cy = 0, n = SEG) => Array.from({ length: n }, (_, i) => [cx + d / 2 * Math.cos(2 * Math.PI * i / n), cy + d / 2 * Math.sin(2 * Math.PI * i / n)]);
export const regular = (across, n, cx = 0, cy = 0) => circle(across / Math.cos(Math.PI / n), cx, cy, n); // by the size across its flats
export function rounded(l, w, r, cx = 0, cy = 0, n = 6) {
  const q = Math.min(r, l / 2 - .01, w / 2 - .01), out = [];
  if (q <= 0) return rect(l, w, cx, cy);
  [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([sx, sy, a0]) => { for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; out.push([cx + sx * (l / 2 - q) + q * Math.cos(a), cy + sy * (w / 2 - q) + q * Math.sin(a)]); } });
  return out;
}
export const area2 = (p) => p.reduce((z, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return z + x * v - u * y; }, 0) / 2;
const ccw = (p) => (area2(p) < 0 ? [...p].reverse() : p), cw = (p) => (area2(p) > 0 ? [...p].reverse() : p);

// ---- the three solids ----
export const prism = (outline, h, mat, holes = []) => ({ k: 'prism', outline: ccw(outline), holes: holes.map(cw), h, mat, m: ID });
export const lathe = (profile, mat, seg = SEG) => ({ k: 'lathe', profile: ccw(profile), seg, mat, m: ID }); // profile: [radius, z]
export const tube = (path, d, mat, inner = 0, seg = 12) => ({ k: 'tube', path, d, inner, seg, mat, m: ID });
export const box = (l, w, h, mat, x = 0, y = 0, z = 0) => at(prism(rect(l, w), h, mat), x, y, z); // centred on x and y, standing on z
export const cyl = (d, h, mat, x = 0, y = 0, z = 0) => at(lathe([[0, 0], [d / 2, 0], [d / 2, h], [0, h]], mat), x, y, z);
export const ring = (od, id, h, mat, x = 0, y = 0, z = 0) => at(lathe([[id / 2, 0], [od / 2, 0], [od / 2, h], [id / 2, h]], mat), x, y, z);

/** A path through these points with each corner bent to radius r. */
export function bend(points, r, steps = 5) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], u = unit(sub(points[i - 1], p)), v = unit(sub(points[i + 1], p)), cos = dot(u, v), half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;
    if (half > 1.565) { out.push(p); continue; }
    const back = Math.min(r / Math.tan(half), len(sub(points[i - 1], p)) * .49, len(sub(points[i + 1], p)) * .49), rr = back * Math.tan(half), mid = unit(add(u, v)), c = add(p, scale(mid, rr / Math.sin(half)));
    const a = sub(add(p, scale(u, back)), c), b = sub(add(p, scale(v, back)), c), sweep = Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (rr * rr))));
    for (let s = 0; s <= steps; s++) { const t = s / steps; out.push(add(c, add(scale(a, Math.sin((1 - t) * sweep) / Math.sin(sweep)), scale(b, Math.sin(t * sweep) / Math.sin(sweep))))); }
  }
  out.push(points[points.length - 1]);
  return out;
}

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return scale(a, 1 / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---- faces: flat polygons seen from outside, each { outer: [[x, y, z]], holes: [...] } ----
const side = (loop, h) => loop.map(([x, y], i) => { const [u, v] = loop[(i + 1) % loop.length]; return { outer: [[x, y, 0], [u, v, 0], [u, v, h], [x, y, h]], holes: [] }; });
function prismFaces({ outline, holes, h }) {
  const up = (p) => p.map(([x, y]) => [x, y, h]), down = (p) => [...p].reverse().map(([x, y]) => [x, y, 0]);
  return [{ outer: up(outline), holes: holes.map(up) }, { outer: down(outline), holes: holes.map(down) }, ...side(outline, h), ...holes.flatMap((q) => side(q, h))];
}
function latheFaces({ profile, seg }) {
  const out = [], spot = (r, z, i) => { const a = 2 * Math.PI * (i % seg) / seg; return [r * Math.cos(a), r * Math.sin(a), z]; }, hoop = (r, z) => Array.from({ length: seg }, (_, i) => spot(r, z, i));
  profile.forEach(([r0, z0], i) => {
    const [r1, z1] = profile[(i + 1) % profile.length];
    if (r0 < 1e-9 && r1 < 1e-9) return; // the axis itself
    if (Math.abs(z0 - z1) < 1e-9) { // a flat end: one face, with a hole when it is a ring
      const big = Math.max(r0, r1), small = Math.min(r0, r1), top = r1 < r0, turn = (p) => (top ? p : [...p].reverse());
      out.push({ outer: turn(hoop(big, z0)), holes: small > 1e-9 ? [turn(hoop(small, z0)).reverse()] : [] });
      return;
    }
    for (let k = 0; k < seg; k++) {
      const a = spot(r0, z0, k), b = spot(r0, z0, k + 1), c = spot(r1, z1, k + 1), d = spot(r1, z1, k);
      out.push({ outer: r0 < 1e-9 ? [a, c, d] : r1 < 1e-9 ? [a, b, c] : [a, b, c, d], holes: [] });
    }
  });
  return out;
}
function tubeFaces({ path, d, inner, seg }) {
  const dir = path.map((p, i) => unit(add(i ? unit(sub(p, path[i - 1])) : [0, 0, 0], i < path.length - 1 ? unit(sub(path[i + 1], p)) : [0, 0, 0])));
  let u = unit(cross(dir[0], Math.abs(dir[0][2]) < .9 ? [0, 0, 1] : [1, 0, 0]));
  const frames = dir.map((t) => { u = unit(sub(u, scale(t, dot(u, t)))); return [u, cross(t, u)]; }); // carried along, so it never twists
  const rings = (r) => path.map((p, i) => Array.from({ length: seg }, (_, k) => { const a = 2 * Math.PI * k / seg; return add(p, add(scale(frames[i][0], r * Math.cos(a)), scale(frames[i][1], r * Math.sin(a)))); }));
  const wall = (rs, out) => rs.slice(1).flatMap((b, i) => b.flatMap((_, k) => { const n = (k + 1) % seg, a = rs[i], q = [a[k], a[n], b[n], b[k]], t = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; return t.map((x) => ({ outer: out ? x : x.reverse(), holes: [] })); }));
  const o = rings(d / 2), n = inner ? rings(inner / 2) : null, last = path.length - 1;
  return [...wall(o, true), ...(n ? wall(n, false) : []), { outer: [...o[0]].reverse(), holes: n ? [[...n[0]]] : [] }, { outer: o[last], holes: n ? [[...n[last]].reverse()] : [] }];
}
const cache = new WeakMap();
export function faces(solid) {
  if (!cache.has(solid)) { const f = (solid.k === 'prism' ? prismFaces : solid.k === 'lathe' ? latheFaces : tubeFaces)(solid), m = solid.m || ID; cache.set(solid, f.map((q) => ({ outer: q.outer.map((p) => apply(m, p)), holes: q.holes.map((h) => h.map((p) => apply(m, p))) }))); }
  return cache.get(solid);
}
export function normal(loop) { // Newell: right for any flat polygon
  const n = [0, 0, 0];
  loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); });
  return unit(n);
}

/** Triangles of one solid: [{ p: [a, b, c], n }]. */
export function triangles(solid) {
  return faces(solid).flatMap(({ outer, holes }) => {
    const n = normal(outer);
    if (outer.length === 3 && !holes.length) return [{ p: outer, n }];
    const u = unit(sub(outer[1], outer[0])), v = cross(n, u), all = [outer, ...holes].flat(), flat = all.flatMap((p) => [dot(p, u), dot(p, v)]), starts = [];
    holes.reduce((z, h) => { starts.push(z); return z + h.length; }, outer.length);
    const idx = earcut(flat, starts), out = [];
    for (let i = 0; i < idx.length; i += 3) { const t = [all[idx[i]], all[idx[i + 1]], all[idx[i + 2]]]; out.push({ p: dot(cross(sub(t[1], t[0]), sub(t[2], t[0])), n) < 0 ? t.reverse() : t, n }); }
    return out;
  });
}

/** Cubic millimetres, true for the real curve and not for the straight-sided copy of it. */
export function volume(s) {
  if (s.k === 'prism') return s.h * (Math.abs(area2(s.outline)) - s.holes.reduce((z, h) => z + Math.abs(area2(h)), 0));
  if (s.k === 'tube') return Math.PI / 4 * (s.d ** 2 - s.inner ** 2) * s.path.slice(1).reduce((z, p, i) => z + len(sub(p, s.path[i])), 0);
  return Math.abs(s.profile.reduce((z, [r0, z0], i) => { const [r1, z1] = s.profile[(i + 1) % s.profile.length]; return z + (z1 - z0) * (r0 * r0 + r0 * r1 + r1 * r1); }, 0)) * Math.PI / 3;
}
export const meshVolume = (solid) => triangles(solid).reduce((z, { p: [a, b, c] }) => z + dot(a, cross(b, c)), 0) / 6;
export function bounds(solids) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  solids.forEach((s) => faces(s).forEach((f) => f.outer.forEach((p) => p.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }))));
  return { lo, hi, size: hi.map((v, i) => v - lo[i]) };
}
