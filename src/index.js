// The catalogue: find a part, make it in 3D at a listed size or your own, and write it to a file.
import fixings from './parts/fixings.js';
import structure from './parts/structure.js';
import services from './parts/services.js';
import finishes from './parts/finishes.js';
import launch from './parts/launch.js';
import { MATERIALS } from './materials.js';
import { bounds, volume, meshVolume } from './shapes.js';

export const FAMILIES = Object.freeze([...fixings, ...structure, ...services, ...finishes, ...launch]);
const byId = new Map(FAMILIES.map((f) => [f.id, f]));
export const GROUPS = Object.freeze([...new Set(FAMILIES.map((f) => f.group))]);

/** Every listed part: [{ id: 'hex-bolt/M12x80', family, size, n, group, sure }]. */
export const list = () => FAMILIES.flatMap((f) => Object.keys(f.sizes).map((size) => ({ id: `${f.id}/${size}`, family: f.id, size, n: `${f.n}, ${size}`, group: f.group, sure: f.src.sure })));
/** Parts whose name, group or size holds every word typed. */
export function search(text) { const words = String(text).toLowerCase().split(/\s+/).filter(Boolean); return list().filter((p) => { const hay = `${p.id} ${p.n} ${p.group}`.toLowerCase(); return words.every((w) => hay.includes(w)); }); }

const OPTIONS = new Set(['flip', 'sink']), WORDS = { l: 'length', w: 'width', h: 'height', d: 'diameter', t: 'thickness' };
// What a size may be: a listed one when a table hangs on it, a cut length of stock, else half the smallest to twice the largest listed.
function refuse(f, own, listed, free) {
  Object.keys(own).filter((k) => own[k] !== listed[k] && !OPTIONS.has(k)).forEach((k) => {
    const v = own[k], word = WORDS[k] || k;
    if (!(k in listed)) throw new RangeError(`${f.n} has no size called ${k}. It has ${Object.keys(listed).join(', ')}.`);
    if (typeof listed[k] !== 'number') return;
    if (!Number.isFinite(v) || v <= 0) throw new RangeError(`The ${word} must be a number above 0.`);
    const all = Object.values(f.sizes).map((s) => s[k]).filter((x) => typeof x === 'number'), lo = f.cut?.includes(k) ? 20 : Math.min(...all) / 2, hi = f.cut?.includes(k) ? 12000 : Math.max(...all) * 2;
    if (f.fixed?.includes(k) && !all.includes(v)) throw new RangeError(`${f.n} is made only in these sizes for its ${word}: ${[...new Set(all)].join(', ')} mm.`);
    if (!free && (v < lo || v > hi)) throw new RangeError(`The ${word} of this part can be from ${Math.round(lo * 10) / 10} to ${Math.round(hi * 10) / 10} mm.`);
  });
}
const sound = (solids) => solids.every((s) => { const v = volume(s), m = meshVolume(s); return Number.isFinite(v) && v > .01 && m > v * .8 && m < v * 1.2; });

/** One part in 3D. id: 'door/900x2100', or 'door' for its first size. own: sizes to change, in mm, such as { l: 850 }.
 * free: a plan's own size, however large, as long as the part still comes out whole. */
export function make(id, own = {}, { free = false } = {}) {
  const [name, ...rest] = String(id).split('/'), f = byId.get(name), size = rest.join('/') || Object.keys(f?.sizes || {})[0];
  if (!f || !f.sizes[size]) throw new RangeError(`There is no part called ${id}.`);
  const listed = f.sizes[size], custom = Object.keys(own).some((k) => own[k] !== listed[k] && !OPTIONS.has(k)), p = { ...listed, ...own };
  refuse(f, own, listed, free);
  const solids = f.make(p), box = bounds(solids);
  if (custom && !sound(solids)) throw new RangeError(`${f.n} cannot be made at that size: its pieces no longer fit in each other.`);
  const cube = (q) => ['l', 'w', 'h', 'd'].reduce((z, k) => z * (q[k] || 1), 1), kg = typeof f.kg === 'function' ? f.kg(p) : f.kg && f.kg * cube(p) / cube(Object.values(f.sizes)[0]);
  const warn = f.warn?.(p) || '', typical = kg !== undefined;
  return { id: `${f.id}/${size}${custom ? '*' : ''}`, family: f.id, n: custom ? `${f.n}, ${box.size.filter((_, i) => i !== 1).map(Math.round).join(' x ')} mm` : `${f.n}, ${size}`, group: f.group, ifc: f.ifc, type: f.type || null, operation: f.operation || null, solids, size: box.size.map((v) => Math.round(v * 10) / 10), box,
    massKg: typical ? kg : solids.reduce((z, s) => z + volume(s) * 1e-9 * MATERIALS[s.mat].density, 0), massFrom: typical ? 'a usual mass for the whole thing' : 'its volume', params: p, warn, note: [f.note, warn].filter(Boolean).join(' '),
    source: custom && f.src.sure === 'standard' && !f.cut?.some((k) => own[k] !== undefined) ? { std: `${f.src.std}, with sizes changed by you`, sure: 'custom' } : f.src, needs: (f.needs?.(p) || []).map(([part, qty]) => ({ part, qty })) };
}

/** Everything a list of parts is put together with, down to the screws: [{ part, n, qty }], sorted by name. */
export function takeoff(parts) {
  const sum = new Map(), add = (id, qty, depth) => { sum.set(id, (sum.get(id) || 0) + qty); if (depth < 6) make(id).needs.forEach((x) => add(x.part, x.qty * qty, depth + 1)); };
  parts.forEach((p) => (p.needs || []).forEach((x) => add(x.part, x.qty, 0)));
  return [...sum].map(([part, qty]) => ({ part, n: make(part).n, qty: Math.ceil(qty - 1e-9) })).sort((a, b) => a.n.localeCompare(b.n));
}
export { MATERIALS };
export { write, FORMATS } from './export/index.js';
export { houseParts } from './house.js';
export { triangles, faces, bounds, volume } from './shapes.js';
