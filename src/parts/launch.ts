// The furniture and party pieces the launch needs, made from the kit's own three solids so that every format holds them.
// A soft part is a crowned cross-section pushed straight, swept round an arc or turned, with a tube for its welt.
// Millimetres, z up, a piece's front faces -y. launch.js beside this file is built from it: npm run build.
import * as shapes from '../shapes.js';
import { MATERIALS } from '../materials.js';
import finishes from './finishes.js';

export type V2 = [number, number];
export type V3 = [number, number, number];
export type Mat = 'fabric' | 'cloth' | 'mattress' | 'wood' | 'ply' | 'white' | 'black' | 'iron' | 'chrome' | 'aluminium' | 'brass' | 'copper' | 'plastic' | 'rubber' | 'leaf' | 'light' | 'ceramic' | 'solar';

interface Common { mat: Mat; m: readonly number[]; slot?: string; uv?: V2 }
export type Solid = Common & (
  | { k: 'prism'; outline: V2[]; holes: V2[][]; h: number }
  | { k: 'lathe'; profile: V2[]; seg: number }
  | { k: 'tube'; path: V3[]; d: number; inner: number; seg: number }
);
interface Triangle { p: [V3, V3, V3]; n: V3 }
interface Kit {
  ID: readonly number[];
  prism(outline: V2[], h: number, mat: Mat, holes?: V2[][]): Solid;
  lathe(profile: V2[], mat: Mat, seg?: number): Solid;
  tube(path: V3[], d: number, mat: Mat, inner?: number, seg?: number): Solid;
  put(solid: Solid, ...matrices: (readonly number[])[]): Solid;
  shift(x: number, y: number, z: number): number[];
  spin(axis: 'x' | 'y' | 'z', deg: number): number[];
  rounded(l: number, w: number, r: number, cx?: number, cy?: number, n?: number): V2[];
  bend(points: V3[], r: number, steps?: number): V3[];
  apply(m: readonly number[], p: V3): V3;
  triangles(solid: Solid): Triangle[];
}
const kit = shapes as unknown as Kit;
const { prism, lathe, tube, put, shift, spin, rounded, bend } = kit;

export interface Size { l: number; w: number; h: number }
export interface Child { id: string; at: V3; turn: number; lo: V3; hi: V3 }
/** One material slot, ready for a GPU: three numbers a corner, two for uv. All lengths in mm, z up. */
export interface SlotMesh { slot: string; mat: Mat; colour: string; roughness: number; metalness: number; opacity: number; positions: number[]; normals: number[]; uvs: number[] }
export interface Family {
  id: string; n: string; group: string; ifc: string; type?: string;
  src: { std: string; sure: 'typical' };
  kg?: number;
  fixed: string[];
  sizes: Record<string, Size>;
  make(size: Size): Solid[];
  mesh(solids: Solid[]): SlotMesh[];
  needs?(): [string, number][];
  children?: Child[];
}

const RAD = Math.PI / 180;
const WELT = 8;

// ---- building blocks ----
const tag = (slot: string, ...solids: Solid[]): Solid[] => solids.map((s) => ({ ...s, slot }));
const move = (s: Solid, x: number, y: number, z: number): Solid => put(s, shift(x, y, z));
const rod = (path: V3[], d: number, mat: Mat): Solid => tube(path, d, mat, 0, 12);
const turned = (profile: V2[], mat: Mat, seg = 32): Solid => lathe(profile, mat, seg);
const plate = (l: number, w: number, r: number, h: number, mat: Mat, z = 0, x = 0, y = 0): Solid => move(prism(rounded(l, w, r), h, mat), x, y, z);

/** A circle of thick cord lying flat, radius R at height z: welts and rings. */
function hoop(R: number, z: number, d: number, mat: Mat, seg = 40): Solid {
  return lathe(Array.from({ length: 10 }, (_, i): V2 => [R + (d / 2) * Math.cos(i * 36 * RAD), z + (d / 2) * Math.sin(i * 36 * RAD)]), mat, seg);
}
/** A disc with both rims rounded. */
function disc(R: number, h: number, edge: number, mat: Mat, z = 0, seg = 32): Solid {
  const e = Math.min(edge, h / 2 - .5);
  const arc = (cz: number, from: number): V2[] => [0, 1, 2, 3].map((i) => [R - e + e * Math.cos((from + i * 30) * RAD), cz + e * Math.sin((from + i * 30) * RAD)]);
  return move(turned([[0, 0], ...arc(e, -90), ...arc(h - e, 0), [0, h]], mat, seg), 0, 0, z);
}
function ellipsoid(rx: number, rz: number, mat: Mat, seg = 12, steps = 6): Solid {
  return turned(Array.from({ length: steps + 1 }, (_, i): V2 => {
    const a = (-90 + (180 * i) / steps) * RAD;
    return [i === 0 || i === steps ? 0 : rx * Math.cos(a), rz * Math.sin(a)];
  }), mat, seg);
}
/** The cross-section of a cushion, d deep and t high: rounded corners r and a top that swells by c across the whole depth. Starts mid-bottom. */
function crown(d: number, t: number, radius: number, c: number, n = 3, k = 6): V2[] {
  const r = Math.min(radius, (t - c) / 2 - .5, d / 2 - .5), shoulder = t - c - r;
  const arc = (cu: number, cv: number, from: number): V2[] => Array.from({ length: n + 1 }, (_, i) => [cu + r * Math.cos((from + (90 * i) / n) * RAD), cv + r * Math.sin((from + (90 * i) / n) * RAD)]);
  const top = Array.from({ length: k - 1 }, (_, i): V2 => [d - r - ((d - 2 * r) * (i + 1)) / k, t - c]);
  const swell = ([u, v]: V2): V2 => [u, v > shoulder ? v + c * (1 - (u / (d / 2) - 1) ** 2) * ((v - shoulder) / r) : v];
  return [[d / 2, 0], ...arc(d - r, r, -90), ...[...arc(d - r, shoulder, 0), ...top, ...arc(r, shoulder, 90)].map(swell), ...arc(r, r, 180)];
}
/** The highest point of a section above u. */
function topAt(section: V2[], u: number): number {
  return Math.max(...section.map((a, i) => {
    const b = section[(i + 1) % section.length];
    return a[0] !== b[0] && (u - a[0]) * (u - b[0]) <= 0 ? a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]) : -Infinity;
  }));
}
/** A (y, z) section pushed along x, centred on x. */
const slab = (section: V2[], width: number, mat: Mat): Solid => put(prism(section, width, mat), spin('x', 90), spin('z', 90), shift(-width / 2, 0, 0));
/** A convex outline grown outwards by d, or shrunk when d is negative. */
function offset(loop: V2[], d: number): V2[] {
  const turn = Math.sign(loop.reduce((z, [x, y], i) => z + x * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * y, 0));
  const out = loop.map((a, i): V2 => {
    const b = loop[(i + 1) % loop.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(turn * (b[1] - a[1])) / l, (-turn * (b[0] - a[0])) / l];
  });
  return loop.map(([x, y], i): V2 => {
    const p = out[(i + loop.length - 1) % loop.length], q = out[i], k = d / (1 + p[0] * q[0] + p[1] * q[1]);
    return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k];
  });
}
/** The cord sewn round one end of a cushion, standing out by half its width. A flat band: far fewer triangles than a tube. */
const welt = (section: V2[], x: number, mat: Mat): Solid => move(put(prism(offset(section, WELT / 2), WELT, mat, [offset(section, -WELT / 2)]), spin('x', 90), spin('z', 90)), x - WELT / 2, 0, 0);

/** A boxed cushion filling width x depth x height, its two ends welted. section maps (depth, height) to (y, z). */
function cushion(width: number, depth: number, height: number, r: number, c: number, mat: Mat, slot: string, section: (u: number, v: number) => V2, x = 0): Solid[] {
  const body = crown(depth - WELT, height - WELT, r, c).map(([u, v]) => section(u + WELT / 2, v + WELT / 2));
  const half = (width - WELT) / 2;
  return [
    ...tag(slot, move(slab(body, width - WELT, mat), x, 0, 0)),
    ...tag('piping', welt(body, x - half, mat), welt(body, x + half, mat)),
  ];
}

/** A pad l by w and t thick whose edge is rolled right round: a core with a round tube along its rim, z from 0 to t. */
function pillow(l: number, w: number, r: number, t: number, mat: Mat, edge: Mat = mat): Solid[] {
  const outline = rounded(l - t, w - t, Math.max(r - t / 2, 8)), start: V2 = [0, -(w - t) / 2];
  const rim = [start, ...outline.slice(21), ...outline.slice(0, 21), start].map(([u, v]): V3 => [u, v, t / 2]);
  return [prism(outline, t, mat), rod(rim, t, edge)];
}

/** A (radius, z) section carried from one angle to another in short straight lengths. Degrees from +y towards +x. */
function sweep(section: V2[], from: number, to: number, count: number, mat: Mat, slot: string, ends: boolean): Solid[] {
  const step = (to - from) / count;
  const R = Math.max(...section.map(([u]) => u));
  const width = 2 * R * Math.tan((step / 2) * RAD);
  const turn = (i: number): number[] => spin('z', -(from + step * (i + .5)));
  const slices = Array.from({ length: count }, (_, i): Solid => ({ ...put(slab(section, width, mat), turn(i)), slot, uv: [0, i * width] }));
  const cords = ends ? [put(welt(section, -width / 2, mat), turn(0)), put(welt(section, width / 2, mat), turn(count - 1))] : [];
  return [...slices, ...tag('piping', ...cords)];
}

const round = (p: V2, R: number): V3 => [p[0] * Math.cos(R), p[0] * Math.sin(R), p[1]];

// ---- the pieces ----
function roundSofa({ l, h }: Size): Solid[] {
  const R = l / 2;
  const ringSection = crown(R - 300, 180, 60, 28, 3, 6).map(([u, v]): V2 => [u + 300, v + 270]);
  const topSeam = [330, 380, 470, (R + 300) / 2, R - 130, R - 62, R - 22].map((r): V2 => [r, topAt(ringSection, r)]);
  const column: V2[] = [[356, 440], [340, 500], [318, 570], [298, 640], [285, h - 110]];
  const seams = (line: V2[], count: number, first: number, d: number): Solid[] => Array.from({ length: count }, (_, i) => rod(line.map((p) => round(p, (first + (360 * i) / count) * RAD)), d, 'cloth'));
  return [
    ...tag('legs', ...Array.from({ length: 8 }, (_, i) => move(turned([[0, 0], [20, 0], [34, 112], [0, 112]], 'wood', 12), (R - 120) * Math.cos((22.5 + 45 * i) * RAD), (R - 120) * Math.sin((22.5 + 45 * i) * RAD), 0))),
    ...tag('base', disc(R - 14, 165, 32, 'fabric', 106, 40)),
    ...tag('seat', turned(ringSection, 'fabric', 48)),
    ...tag('back', turned([[0, 270], [372, 270], [372, 400], ...column, [0, h - 110]], 'fabric', 40)),
    ...tag('back-roll', turned([[0, h - 126], [255, h - 126], [296, h - 110], [312, h - 76], [300, h - 42], [262, h - 18], [170, h - 4], [0, h]], 'fabric', 40)),
    ...tag('buttons', ...Array.from({ length: 10 }, (_, i) => move(ellipsoid(17, 17, 'cloth', 12, 4), ...round([312, 575], (18 + 36 * i) * RAD)))),
    ...tag('piping', hoop(R - 18, topAt(ringSection, R - 18), 13, 'cloth'), hoop(R - 18, 288, 13, 'cloth'), hoop(R - 20, 262, 11, 'cloth'), hoop(362, 436, 14, 'cloth', 32), hoop(300, h - 108, 12, 'cloth', 32), hoop(276, h - 25, 9, 'cloth', 32), ...seams(topSeam, 8, 0, 10), ...seams(column, 12, 0, 8)),
  ];
}

function curvedSofa({ l, w, h }: Size): Solid[] {
  const R = 1900, count = 21, arm = 160;
  const half = Math.asin(l / 2 / R) / RAD;
  const inner = (R - w) / Math.cos(half * RAD);
  const span = half - 3.5;
  const band = (a: number, b: number, z0: number, z1: number, r: number, c: number): V2[] => crown(b - a, z1 - z0, r, c, 3, 4).map(([u, v]) => [u + a, v + z0]);
  const three = (section: V2[], slot: string, end: number): Solid[] => {
    const each = (2 * end) / 3;
    return [0, 1, 2].flatMap((i) => sweep(section, -end + i * each + .45, -end + (i + 1) * each - .45, 7, 'fabric', slot, true)).map((s) => (s.slot === 'piping' ? { ...s, mat: 'cloth' as const } : s));
  };
  const armAt = (side: 1 | -1): Solid[] => cushion(R - inner, arm, 505, 60, 12, 'fabric', 'arm', (u, v) => [side * u, v + 100])
    .map((s) => put({ ...s, mat: s.slot === 'piping' ? 'cloth' : s.mat }, spin('z', 90), shift(0, (R + inner) / 2, 0), spin('z', -side * half)));
  const leg = (radius: number, deg: number): Solid => move(turned([[0, 0], [18, 0], [30, 104], [0, 104]], 'wood', 16), radius * Math.sin(deg * RAD), radius * Math.cos(deg * RAD), 0);
  return [
    ...tag('legs', ...[-1, -.34, .34, 1].flatMap((k) => [leg(R - 90, k * (half - 3)), leg(inner + 90, k * (half - 5))])),
    ...sweep(band(inner, R, 100, 275, 30, 2), -span, span, count, 'fabric', 'base', false),
    ...sweep(band(R - 170, R, 255, h - 4, 70, 8), -span, span, count, 'fabric', 'back', true),
    ...three(band(inner + 12, R - 165, 270, 455, 60, 26), 'seat', half - 4.5),
    ...three(band(R - 370, R - 130, 440, h - 55, 85, 30), 'back-cushion', half - 4.5),
    ...armAt(1), ...armAt(-1),
  ].map((s) => move(s, 0, -(R - w / 2), 0));
}

function floorLamp({ l, h }: Size): Solid[] {
  const R = l / 2, low = h - 320;
  return [
    ...tag('base', disc(R * .72, 30, 13, 'black', 0, 40), turned([[0, 30], [44, 30], [17, 62], [0, 62]], 'black')),
    ...tag('stem', rod([[0, 0, 50], [0, 0, h - 160]], 24, 'brass'), move(turned([[0, 0], [20, 0], [20, 34], [0, 34]], 'brass', 16), 0, 0, h - 270), move(ellipsoid(15, 17, 'brass'), 0, 0, h - 150),
      ...[0, 120, 240].map((a) => rod([[0, 0, h - 165], [(R - 24) * Math.cos(a * RAD), (R - 24) * Math.sin(a * RAD), h - 165]], 6, 'brass'))),
    ...tag('shade', turned([[R - 3, low], [R, low], [R * .84, h - 3], [R * .84 - 3, h - 3]], 'light', 48)),
    ...tag('trim', hoop(R - 3, low + 4, 6, 'brass', 48), hoop(R * .84 - 3, h - 3, 6, 'brass', 48), ...[330, 720].map((z) => disc(17, 26, 7, 'brass', z, 20))),
    ...tag('bulb', move(ellipsoid(42, 52, 'light', 16, 8), 0, 0, h - 205)),
  ];
}

function openShelf({ l, w, h }: Size): Solid[] {
  const x = l / 2 - 13, y = w / 2 - 13, boards = [90, 450, 810, 1170].map((z) => (z / 1400) * h);
  const board = (z: number): Solid => slab(crown(w - 6, 24, 9, 1).map(([u, v]) => [u - w / 2 + 3, v + z]), l - 30, 'wood');
  return [
    ...tag('frame', ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [rod([[sx * x, sy * y, 6], [sx * x, sy * y, h - 9]], 26, 'black'), move(disc(13, 9, 4, 'black', 0, 16), sx * x, sy * y, h - 9), move(disc(13, 7, 3, 'rubber', 0, 16), sx * x, sy * y, 0)]))),
    ...tag('boards', ...boards.map(board), slab(crown(w - 6, 22, 9, 1).map(([u, v]) => [u - w / 2 + 3, v + h - 40]), l - 30, 'wood')),
    ...tag('rails', ...boards.flatMap((z) => [rod([[-x, y, z + 75], [x, y, z + 75]], 10, 'black'), ...[-1, 1].map((s) => rod([[s * x, -y, z - 8], [s * x, y, z - 8]], 12, 'black'))]),
      rod([[-x, y + 4, boards[1] + 75], [x, y + 4, boards[3] - 30]], 8, 'black'), rod([[x, y + 4, boards[1] + 75], [-x, y + 4, boards[3] - 30]], 8, 'black')),
  ];
}

function foldingChair({ l, w, h }: Size): Solid[] {
  const x = l / 2 - 14, foot = w / 2 - 14;
  const upright = (s: number): Solid => rod(bend([[s * x, -foot, 12], [s * x, 58, 445], [s * x, 140, h - 30]], 160, 6), 22, 'iron');
  const prop = (s: number): Solid => rod([[s * (x - 25), foot, 12], [s * (x - 25), -165, 438]], 22, 'iron');
  const across = (half: number, y: number, z: number, d: number): Solid => rod([[-half, y, z], [half, y, z]], d, 'iron');
  return [
    ...tag('feet', ...[-1, 1].flatMap((s) => [move(disc(14, 24, 5, 'rubber', 0, 16), s * x, -foot, 0), move(disc(14, 24, 5, 'rubber', 0, 16), s * (x - 25), foot, 0)])),
    ...tag('frame', upright(-1), upright(1), prop(-1), prop(1), across(x, -foot + 40, 75, 16), across(x - 25, foot - 40, 75, 16), across(x - 25, -160, 432, 18), across(x, 50, 432, 18)),
    ...tag('pivot', across(x + 6, -30, 312, 10), ...[-1, 1].map((s) => put(disc(11, 6, 2, 'chrome', -3, 16), spin('y', 90), shift(s * (x + 8), -30, 312)))),
    ...cushion(390, 390, 40, 10, 7, 'fabric', 'seat', (u, v) => [u - 225, v + 436]),
    ...cushion(424, 170, 34, 8, 7, 'fabric', 'backrest', (u, v) => [58 + ((h - 615 + u) * 82) / (h - 475) + 17 - v, h - 170 + u]),
  ];
}

/** A flat bough with needle-like teeth, its tip reaching exactly `reach` from the trunk. */
function bough(reach: number, wide: number, droop: number, z: number, deg: number, roll: number): Solid {
  const thick = 4, long = (reach - Math.max(0, thick * Math.cos(roll * RAD) * Math.sin(droop * RAD))) / Math.cos(droop * RAD);
  const half: V2[] = [[.1, .1], [.42, .5], [.3, .07], [.66, .42], [.55, .06], [.9, .24]];
  const outline: V2[] = [[0, -7], ...half.map(([u, v]): V2 => [u * long, -v * wide]), [long, 0], ...[...half].reverse().map(([u, v]): V2 => [u * long, v * wide]), [0, 7]];
  return put(prism(outline, thick, 'leaf'), spin('x', roll), spin('y', droop), shift(0, 0, z), spin('z', deg));
}

function litTree({ l, h }: Size): Solid[] {
  const R = l / 2, tiers = 11, z0 = 330, z1 = h - 250;
  const reachAt = (z: number): number => Math.max(90, R * (1 - (z - z0) / (h - 190 - z0)));
  const boughs = Array.from({ length: tiers }, (_, i) => {
    const z = z0 + ((z1 - z0) * i) / (tiers - 1), reach = reachAt(z), count = i === 0 ? 16 : i < 4 ? 14 : i < 8 ? 12 : 8, offset = i % 2 ? 180 / count : 0;
    return [
      ...Array.from({ length: count }, (_, k) => bough(k % 2 && i ? reach * .88 : reach, Math.min(230, reach * .62), 16 + (k % 3) * 6, z + (k % 2) * 26, offset + (360 * k) / count, i ? (k % 2 ? 22 : -22) : 0)),
      ...Array.from({ length: count / 2 }, (_, k) => bough(reach * .68, Math.min(230, reach * .7), -8 - (k % 2) * 8, z + 66, offset + 180 / count + (720 * k) / count, k % 2 ? 35 : -35)),
    ];
  }).flat();
  const tip = Array.from({ length: 6 }, (_, k) => bough(70, 70, -68, h - 235, 60 * k, 30));
  const onCone = (turns: number, t: number, out: number, z: number): V3 => [reachAt(z) * out * Math.cos(2 * Math.PI * turns * t), reachAt(z) * out * Math.sin(2 * Math.PI * turns * t), z];
  const wire = (t: number): V3 => onCone(6, t, .8, z0 + 10 + (h - 270 - z0) * t);
  const bauble = (i: number): Solid[] => {
    const t = (i + .5) / 24, [x, y, z] = onCone(9.3, t, .85, z0 - 20 + (h - 340 - z0) * t), r = 38 - 14 * t, mat = (['brass', 'copper', 'chrome'] as const)[i % 3];
    return [...tag(`bauble-${mat}`, move(ellipsoid(r, r, mat, 12, 5), x, y, z)), ...tag('bauble-cap', move(turned([[0, 0], [7, 0], [7, 10], [0, 10]], 'brass', 12), x, y, z + r - 3))];
  };
  const star = Array.from({ length: 10 }, (_, i): V2 => {
    const r = i % 2 ? 34 : 82, a = (90 + 36 * i) * RAD;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  return [
    ...tag('pot', turned([[0, 0], [150, 0], [164, 14], [192, 205], [200, 210], [200, 232], [174, 232], [170, 215], [0, 215]], 'copper', 32)),
    ...tag('trunk', turned([[0, 215], [42, 215], [12, h - 140], [0, h - 140]], 'wood', 12)),
    ...tag('needles', ...boughs, ...tip),
    ...tag('needles-core', turned([[0, 300], [170, 330], [20, h - 330], [0, h - 300]], 'leaf', 12)),
    ...tag('light-wire', rod(Array.from({ length: 121 }, (_, i) => wire(i / 120)), 3, 'leaf')),
    ...tag('lights', ...Array.from({ length: 72 }, (_, i) => { const [x, y, z] = wire((i + .5) / 72); return move(turned([[0, -15], [10, 0], [0, 13]], 'light', 12), x, y, z - 11); })),
    ...Array.from({ length: 24 }, (_, i) => bauble(i)).flat(),
    ...tag('star', put(prism(star, 18, 'brass'), spin('x', 90), shift(0, 9, h - 82))),
  ];
}

function lightString({ l, w, h }: Size): Solid[] {
  const hooks = [-l / 2 + 15, -l / 6, l / 6, l / 2 - 15], high = h - 10, sag = 48, r = w / 2;
  const hang = (i: number, s: number): V3 => [hooks[i] + (hooks[i + 1] - hooks[i]) * s, 0, high - sag * 4 * s * (1 - s)];
  const pear: V2[] = [[0, 0], [17, 5], [27, 18], [r, 35], [26, 54], [16, 70], [11, 80], [0, 80]];
  return [
    ...tag('cable', ...[0, 1, 2].map((i) => rod(Array.from({ length: 13 }, (_, k) => hang(i, k / 12)), 5, 'black'))),
    ...tag('hooks', ...hooks.map((x) => move(disc(6, h - high + 6, 2.5, 'brass', 0, 16), x, 0, high - 6)),
      ...[-1, 1].map((s) => put(disc(9, 24, 4, 'black', -12, 16), spin('y', 90), shift(s * (l / 2 - 12), 0, high)))),
    ...[0, 1, 2].flatMap((i) => [.1, .3, .5, .7, .9].flatMap((s) => {
      const [x, y, z] = hang(i, s);
      return [...tag('sockets', move(turned([[0, 0], [12, 0], [12, 22], [0, 22]], 'black', 16), x, y, z - 22)), ...tag('caps', disc(13, 10, 4, 'brass', 0, 16)).map((q) => move(q, x, y, z - 30)), ...tag('bulbs', move(turned(pear, 'light', 16), x, y, z - 22 - 80 + .001))];
    })),
  ];
}

function roundTable({ l, h }: Size): Solid[] {
  const R = l / 2;
  return [
    ...tag('top', turned([[0, h - 40], [R - 110, h - 40], [R - 6, h - 17], [R, h - 11], [R - 2, h - 4], [R - 10, h], [0, h]], 'wood', 64)),
    ...tag('collar', turned([[0, h - 58], [200, h - 58], [215, h - 40], [0, h - 40]], 'wood', 48)),
    ...tag('pedestal', turned([[0, 12], [R * .55 - 12, 12], [R * .55, 20], [R * .55 - 4, 30], [240, 44], [150, 62], [95, 105], [66, 180], [55, 300], [50, 450], [60, 580], [88, h - 120], [150, h - 75], [200, h - 58], [0, h - 58]], 'wood', 48)),
    ...tag('glides', ...[45, 135, 225, 315].map((a) => move(disc(22, 14, 5, 'black', 0, 16), R * .46 * Math.cos(a * RAD), R * .46 * Math.sin(a * RAD), 0))),
  ];
}

function foldingTable({ l, w, h }: Size): Solid[] {
  const t = 40, [top, edge] = pillow(l, w, 80, t, 'white', 'aluminium'), x = l / 2 - 220, y = w / 2 - 80;
  return [
    ...tag('top', move(top, 0, 0, h - t)),
    ...tag('edge', move(edge, 0, 0, h - t)),
    ...tag('fold', rod([[0, -(w / 2 - 20), h - 1.5], [0, w / 2 - 20, h - 1.5]], 3, 'aluminium')),
    ...tag('frame', ...[-1, 1].flatMap((s) => [
      rod(bend([[s * x, -y, 14], [s * x, -y, h - t - 8], [s * x, y, h - t - 8], [s * x, y, 14]], 60, 5), 30, 'iron'),
      rod([[s * x, -y, 210], [s * x, y, 210]], 22, 'iron'),
      rod([[s * x, 0, 210], [s * (x - 300), 0, h - t - 8]], 18, 'iron'),
    ]), ...[-1, 1].map((s) => rod([[-x - 40, s * y, h - t - 12], [x + 40, s * y, h - t - 12]], 24, 'iron'))),
    ...tag('feet', ...[-1, 1].flatMap((s) => [-1, 1].map((k) => move(disc(19, 26, 6, 'rubber', 0, 16), s * x, k * y, 0)))),
  ];
}

function stool({ l, h }: Size): Solid[] {
  const R = l / 2;
  return [
    ...tag('legs', ...[45, 135, 225, 315].flatMap((a) => {
      const at = (r: number, z: number): V3 => [r * Math.cos(a * RAD), r * Math.sin(a * RAD), z];
      return [rod([at(R - 24, 8), at(R - 70, h - 70)], 30, 'wood'), move(disc(17, 14, 5, 'rubber', 0, 16), ...at(R - 24, 0))];
    })),
    ...tag('foot-ring', hoop(R - 48, 160, 18, 'iron')),
    ...tag('seat-base', disc(R - 8, 28, 10, 'wood', h - 84, 40)),
    ...tag('seat', turned([[0, h - 58], [R - 14, h - 58], [R - 3, h - 50], [R, h - 36], [R - 3, h - 22], [R - 18, h - 11], [R - 60, h - 3], [0, h]], 'cloth', 40)),
    ...tag('piping', hoop(R - 9, h - 19, 8, 'cloth'), hoop(R - 9, h - 52, 8, 'cloth')),
  ];
}

function floorCushion({ l, h }: Size): Solid[] {
  const R = l / 2;
  const top: V2[] = [[40, h - 24], [90, h - 7], [160, h - 3], [225, h - 10], [R - 30, h - 24]];
  return [
    ...tag('body', turned([[0, 0], [R - 55, 0], [R - 18, 9], [R - 9, 32], [R - 5, 68], [R - 10, h - 54], ...[...top].reverse(), [0, h - 32]], 'fabric', 48)),
    ...tag('button', move(ellipsoid(30, 12, 'cloth', 16), 0, 0, h - 24)),
    ...tag('piping', hoop(R - 6, 68, 12, 'cloth', 40), hoop(R - 24, h - 27, 11, 'cloth'), hoop(R - 17, 17, 10, 'cloth'),
      ...Array.from({ length: 8 }, (_, i) => rod([[34, h - 28] as V2, ...top].map((p) => round(p, (45 * i) * RAD)), 6, 'cloth'))),
  ];
}

function officeChair({ l, w, h }: Size): Solid[] {
  const R = w / 2 - 28;
  const casters = [0, 1, 2, 3, 4].flatMap((i) => {
    const turn = spin('z', 270 + 72 * i);
    const wheel = (y: number): Solid => put(disc(28, 17, 6, 'rubber', -8.5, 24), spin('x', 90), shift(R, y, 28), turn);
    return [
      ...tag('casters', wheel(-13), wheel(13), put(plate(44, 16, 7, 26, 'black', 38, R - 4), turn), put(rod([[R - 8, 0, 56], [R - 8, 0, 82]], 14, 'chrome'), turn)),
      ...tag('base', put(rod([[20, 0, 108], [R - 8, 0, 78]], 36, 'black'), turn)),
    ];
  });
  const back = w / 2 - 70;
  const upright = (pad: Solid[], z: number, y: number): Solid[] => pad.map((s) => put(s, spin('x', 90), shift(0, y, z)));
  const cord = (cw: number, ch: number, z: number, y: number): Solid => rod([...rounded(cw, ch, 80), rounded(cw, ch, 80)[0]].map(([u, v]): V3 => [u, y, z + v]), 7, 'cloth');
  return [
    ...casters,
    ...tag('base', turned([[0, 82], [46, 82], [46, 128], [30, 142], [0, 142]], 'black')),
    ...tag('column', turned([[0, 140], [34, 140], [34, 270], [0, 270]], 'black', 24), turned([[0, 265], [23, 265], [23, 412], [0, 412]], 'chrome', 24)),
    ...tag('mechanism', plate(240, 250, 40, 34, 'black', 400), rod([[80, -40, 410], [225, -40, 395]], 16, 'black')),
    ...tag('seat', ...pillow(500, 480, 120, 70, 'fabric').map((s) => move(s, 0, -10, 430)), ...pillow(420, 400, 110, 34, 'fabric').map((s) => move(s, 0, -10, 478))),
    ...tag('backrest', ...upright(pillow(440, 420, 140, 70, 'fabric'), h - 210, w / 2), ...upright(pillow(320, 150, 70, 36, 'fabric'), h - 300, back + 26)),
    ...tag('piping', cord(350, 330, h - 210, back), rod([...rounded(500, 480, 120, 0, -10), rounded(500, 480, 120, 0, -10)[0]].map(([u, v]): V3 => [u, v, 465]), 7, 'cloth')),
    ...tag('back-bracket', rod(bend([[0, 90, 415], [0, 292, 425], [0, 292, h - 260]], 60, 6), 34, 'black'), plate(130, 20, 8, 190, 'black', h - 340, 0, w / 2 - 12)),
    ...tag('arm-frame', ...[-1, 1].map((s) => rod(bend([[s * 95, 20, 416], [s * (l / 2 - 35), 20, 420], [s * (l / 2 - 35), 20, 668]], 45, 5), 28, 'black'))),
    ...[-1, 1].flatMap((s) => cushion(70, 260, 34, 9, 4, 'fabric', 'armrest', (u, v) => [u - 130, v + 662], s * (l / 2 - 35)).map((q) => ({ ...q, mat: 'black' as const }))),
  ];
}

/** A rounded panel standing across x: seen from the front it is l by h; y0 is its front face. */
const panel = (l: number, h: number, r: number, t: number, mat: Mat, z: number, y0: number): Solid => put(prism(rounded(l, h, r), t, mat), spin('x', 90), shift(0, y0 + t, z + h / 2));

function monitor({ l, w, h }: Size): Solid[] {
  const tall = h - 100;
  return [
    ...tag('foot', plate(270, w, 45, 9, 'aluminium')),
    ...tag('foot-edge', plate(250, w - 20, 38, 3, 'aluminium', 9)),
    ...tag('neck', panel(70, 250, 24, 18, 'aluminium', 8, 44)),
    ...tag('bezel', panel(l, tall, 12, 22, 'black', h - tall, 0)),
    ...tag('screen', panel(l - 18, tall - 34, 3, 2, 'solar', h - tall + 24, -1.5)),
    ...tag('chin', panel(l - 24, 8, 3, 2, 'aluminium', h - tall + 9, -1.5)),
    ...tag('power-light', panel(10, 4, 2, 2, 'light', h - tall + 3, -1.5)),
    ...tag('vents', ...[0, 1, 2, 3].map((i) => panel(220, 6, 3, 3, 'iron', h - tall + 180 + i * 16, 43))),
    ...tag('back', panel(380, 210, 80, 24, 'black', h - tall + 70, 21)),
    ...tag('mount', panel(100, 100, 16, 16, 'aluminium', h - tall + 100, 36)),
  ];
}

function deskLamp({ l, w, h }: Size): Solid[] {
  const R = l / 2, back = w / 2 - R, shade = -w / 2 + 75, elbow: V3 = [0, back + 55, h - 14];
  const pivot = ([x, y, z]: V3): Solid => put(disc(14, 30, 4, 'brass', -15, 24), spin('y', 90), shift(x, y, z));
  return [
    ...tag('base', move(disc(R, 24, 9, 'iron', 0, 40), 0, back, 0), move(turned([[0, 20], [22, 20], [14, 40], [0, 40]], 'brass', 24), 0, back, 0)),
    ...tag('arm', rod([[0, back, 36], elbow], 14, 'brass'), rod([elbow, [0, shade, h - 74]], 14, 'brass')),
    ...tag('joints', pivot([0, back, 42]), pivot(elbow), pivot([0, shade, h - 74])),
    ...tag('shade', move(turned([[72, h - 200], [75, h - 200], [72, h - 172], [63, h - 143], [50, h - 118], [36, h - 100], [27, h - 86], [24, h - 72], [0, h - 72], [0, h - 76], [21, h - 76], [24, h - 87], [33, h - 101], [47, h - 119], [60, h - 144], [69, h - 173]], 'iron', 40), 0, shade, 0)),
    ...tag('switch', move(disc(9, 10, 3, 'brass', 22, 16), 0, back - 55, 0)),
    ...tag('trim', move(hoop(72.5, h - 199, 5, 'brass'), 0, shade, 0)),
    ...tag('bulb', move(ellipsoid(28, 32, 'light', 16, 8), 0, shade, h - 150)),
  ];
}

function balloons({ l, w, h }: Size): Solid[] {
  const rx = 150, rz = 182, colours = ['ceramic', 'brass', 'copper', 'leaf'] as const;
  const X = l / 2 - rx, Y = w / 2 - rx, top = h - rz;
  const spots: V3[] = [[-X, 10, top - 260], [X, 30, top - 230], [-20, -Y, top - 330], [30, Y, top - 290], [-150, -90, top - 110], [160, 80, top - 120], [-120, 140, top - 360], [150, -130, top - 420], [0, 10, top], [-190, -60, top - 430], [60, 20, top - 210]];
  const skin: V2[] = Array.from({ length: 13 }, (_, i) => {
    const a = (-90 + 15 * i) * RAD;
    return [i === 0 || i === 12 ? 0 : rx * Math.cos(a) * (1 - .14 * Math.max(0, -Math.sin(a))), rz * Math.sin(a)];
  });
  return [
    ...tag('weight', disc(62, 50, 18, 'copper', 0, 24), hoop(14, 56, 7, 'chrome', 16)),
    ...spots.flatMap(([x, y, z], i) => {
      const mat = colours[i % colours.length];
      return [
        ...tag(`balloon-${mat}`, move(turned(skin, mat, 24), x, y, z), move(turned([[0, -rz - 18], [13, -rz - 16], [0, -rz + 3]], mat, 12), x, y, z)),
        ...tag('string', rod([[0, 0, 56], [x * .3 + (i % 3) * 14 - 14, y * .3, (z - rz) * .5], [x, y, z - rz - 14]], 3, 'plastic')),
      ];
    }),
  ];
}

// ---- the desk set: a desk, the kit's chair pulled up to it and the launch floor lamp ----
interface Listed { id: string; sizes: Record<string, object>; make(size: object): Solid[] }
const fromKit = (family: string, size: string): Solid[] => {
  const f = (finishes as unknown as Listed[]).find((x) => x.id === family)!;
  return f.make(f.sizes[size]);
};
const LAMP: Size = { l: 400, w: 400, h: 1550 };
const SET: { id: string; at: V3; turn: number; solids: () => Solid[] }[] = [
  { id: 'study-table/1200x600', at: [-225, 175, 0], turn: 0, solids: () => fromKit('study-table', '1200x600') },
  { id: 'chair/450x500', at: [-225, -225, 0], turn: 180, solids: () => fromKit('chair', '450x500') },
  { id: 'floor-lamp-drum/400', at: [625, 275, 0], turn: 0, solids: () => floorLamp(LAMP) },
];
const placed = (c: (typeof SET)[number]): Solid[] => c.solids().map((s) => ({ ...put(s, spin('z', c.turn), shift(...c.at)), slot: `${c.id.split('/')[0]}:${s.slot ?? s.mat}` }));
const extent = (solids: Solid[]): { lo: V3; hi: V3 } => {
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const s of solids) for (const t of kit.triangles(s)) for (const p of t.p) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  return { lo, hi };
};

// ---- render meshes: normals smoothed across edges under 40 degrees, texture coordinates in millimetres ----
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const d = Math.hypot(...a) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };
type Mapper = (t: Triangle, face: number) => V2[];

const flat: Mapper = ({ p, n }) => {
  const u = unit(cross(Math.abs(n[2]) < .9 ? [0, 0, 1] : [0, 1, 0], n)), v = cross(n, u);
  return p.map((q) => [dot(q, u), dot(q, v)]);
};

function mapper(s: Solid): Mapper {
  if (s.k === 'tube') {
    const along = s.path.reduce<number[]>((z, p, i) => [...z, i ? z[i - 1] + Math.hypot(...sub(p, s.path[i - 1])) : 0], []);
    const walls = 2 * s.seg * (s.path.length - 1);
    return (t, f) => {
      if (f >= walls) return flat(t, f);
      const i = Math.floor(f / (2 * s.seg)), k = Math.floor(f / 2) % s.seg;
      const corners: V2[] = f % 2 ? [[k, i], [k + 1, i + 1], [k, i + 1]] : [[k, i], [k + 1, i], [k + 1, i + 1]];
      return corners.map(([around, ring]) => [(around * Math.PI * s.d) / s.seg, along[ring]]);
    };
  }
  if (s.k === 'prism') {
    const edges = [s.outline, ...s.holes].flatMap((loop) => {
      let start = 0;
      return loop.map((a, i) => {
        const b = loop[(i + 1) % loop.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]), edge = { a, b, length, start };
        start += length;
        return edge;
      });
    });
    return (t, f) => {
      if (Math.abs(t.n[2]) > .999) return flat(t, f);
      const e = edges.find(({ a, b, length }) => length > 1e-9 && t.p.every(([x, y]) => {
        const along = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / length;
        return along > -1e-6 && along < length + 1e-6 && Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / length < 1e-6;
      }));
      if (!e) return flat(t, f);
      return t.p.map(([x, y, z]) => [e.start + Math.hypot(x - e.a[0], y - e.a[1]), z]);
    };
  }
  let run = 0;
  const bands = s.profile.map((a, i) => {
    const b = s.profile[(i + 1) % s.profile.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]), band = { a, b, start: run };
    run += length;
    return band;
  });
  const at = ([x, y, z]: V3, [r, h]: V2): boolean => Math.abs(Math.hypot(x, y) - r) < 1e-6 && Math.abs(z - h) < 1e-6;
  return (t, f) => {
    if (Math.abs(t.n[2]) > .999) return flat(t, f);
    const band = bands.find(({ a, b }) => t.p.every((p) => at(p, a) || at(p, b)));
    if (!band) return flat(t, f);
    const middle = Math.atan2(t.p[0][1] + t.p[1][1] + t.p[2][1], t.p[0][0] + t.p[1][0] + t.p[2][0]), R = Math.min(band.a[0], band.b[0]) < 1e-6 ? Math.max(band.a[0], band.b[0]) : (band.a[0] + band.b[0]) / 2; // a cone's tip keeps its area
    return t.p.map((p) => {
      const r = Math.hypot(p[0], p[1]), off = r < 1e-6 ? 0 : Math.atan2(p[1], p[0]) - middle;
      const angle = middle + Math.atan2(Math.sin(off), Math.cos(off));
      return [angle * R, band.start + Math.hypot(r - band.a[0], p[2] - band.a[1])];
    });
  };
}

const CREASE = Math.cos(40 * RAD);
export function meshes(solids: Solid[]): SlotMesh[] {
  const out = new Map<string, SlotMesh>();
  for (const s of solids) {
    const slot = s.slot ?? s.mat, look = (MATERIALS as unknown as Record<Mat, { colour: string; rough: number; metal: number; opacity: number }>)[s.mat];
    let mesh = out.get(`${slot}|${s.mat}`);
    if (!mesh) out.set(`${slot}|${s.mat}`, (mesh = { slot, mat: s.mat, colour: look.colour, roughness: look.rough, metalness: look.metal, opacity: look.opacity, positions: [], normals: [], uvs: [] }));
    const tris = kit.triangles({ ...s, m: kit.ID }), uv = mapper(s), m = s.m, linear = m.map((v, i) => (i % 4 === 3 ? 0 : v));
    const key = (p: V3): string => p.map((v) => Math.round(v * 1e3)).join();
    const near = new Map<string, V3[]>();
    for (const t of tris) for (const p of t.p) {
      const list = near.get(key(p)) ?? [];
      if (!list.some((n) => dot(n, t.n) > .99999)) list.push(t.n);
      near.set(key(p), list);
    }
    const [du, dv] = s.uv ?? [0, 0];
    tris.forEach((t, f) => {
      const coords = uv(t, f);
      t.p.forEach((p, c) => {
        const smooth = near.get(key(p))!.filter((q) => dot(q, t.n) >= CREASE).reduce<V3>((z, q) => [z[0] + q[0], z[1] + q[1], z[2] + q[2]], [0, 0, 0]);
        mesh.positions.push(...kit.apply(m, p));
        mesh.normals.push(...kit.apply(linear, unit(smooth)));
        mesh.uvs.push(coords[c][0] + du, coords[c][1] + dv);
      });
    });
  }
  return [...out.values()];
}

// ---- the catalogue entries ----
interface Entry { id: string; n: string; size: string; l: number; w: number; h: number; make(size: Size): Solid[]; kg?: number; ifc?: string; type?: string; group?: string; chosen?: boolean }
const family = ({ id, n, size, l, w, h, make, kg, ifc = 'IfcFurniture', type, group = 'Furniture', chosen }: Entry): Family => ({
  id, n, group, ifc, type, kg, make, mesh: meshes, fixed: ['l', 'w', 'h'], sizes: { [size]: { l, w, h } },
  src: { std: chosen ? 'Own design for this kit, at a usual trade size' : 'Own design for this kit, at the size in the launch catalogue', sure: 'typical' },
});

const desk: Family = {
  ...family({ id: 'desk-set', n: 'Desk, chair and floor lamp', size: 'work', l: 1650, w: 950, h: 1550, make: () => SET.flatMap(placed) }),
  needs: () => SET.map((c) => [c.id, 1]),
  get children(): Child[] {
    return SET.map((c) => ({ id: c.id, at: c.at, turn: c.turn, ...extent(placed(c)) }));
  },
};

const launch: Family[] = [
  family({ id: 'sofa-round', n: 'Round sofa with a centre back', size: '1800', l: 1800, w: 1800, h: 800, make: roundSofa, kg: 55, type: 'SOFA' }),
  family({ id: 'sofa-curved', n: 'Curved three-seat sofa', size: '2400', l: 2400, w: 1100, h: 800, make: curvedSofa, kg: 75, type: 'SOFA', chosen: true }),
  family({ id: 'floor-lamp-drum', n: 'Floor lamp with a drum shade', size: '400', l: 400, w: 400, h: 1550, make: floorLamp, kg: 6, ifc: 'IfcLightFixture', group: 'Electrical' }),
  family({ id: 'shelf', n: 'Open shelf', size: '800', l: 800, w: 320, h: 1400, make: openShelf, kg: 18, type: 'SHELF' }),
  family({ id: 'chair-fold', n: 'Folding chair with a back', size: '460', l: 460, w: 500, h: 810, make: foldingChair, kg: 4.5, type: 'CHAIR' }),
  family({ id: 'tree-lit', n: 'Decorated tree with lights', size: '2100', l: 1000, w: 1000, h: 2100, make: litTree, kg: 9, ifc: 'IfcFurnishingElement' }),
  family({ id: 'light-string', n: 'String of lights, fixed to a wall', size: '2000', l: 2000, w: 60, h: 160, make: lightString, kg: .4, ifc: 'IfcLightFixture', group: 'Electrical' }),
  family({ id: 'dining-table-round', n: 'Round dining table for six', size: '1200', l: 1200, w: 1200, h: 750, make: roundTable, kg: 38, type: 'TABLE', chosen: true }),
  family({ id: 'table-fold', n: 'Folding buffet table', size: '1830x760', l: 1830, w: 760, h: 740, make: foldingTable, kg: 16, type: 'TABLE', chosen: true }),
  family({ id: 'stool', n: 'Padded stool', size: '350', l: 350, w: 350, h: 460, make: stool, kg: 4, type: 'CHAIR', chosen: true }),
  family({ id: 'floor-cushion', n: 'Floor cushion', size: '600', l: 600, w: 600, h: 160, make: floorCushion, kg: 2.5, chosen: true }),
  family({ id: 'office-chair', n: 'Office chair with arms and castors', size: '650', l: 650, w: 650, h: 1000, make: officeChair, kg: 15, type: 'CHAIR', chosen: true }),
  family({ id: 'monitor', n: 'Monitor on a stand, 27 inch', size: '610', l: 610, w: 200, h: 460, make: monitor, kg: 5.5, ifc: 'IfcElectricAppliance', group: 'Electrical', chosen: true }),
  family({ id: 'desk-lamp', n: 'Jointed desk lamp', size: '450', l: 180, w: 450, h: 500, make: deskLamp, kg: 1.8, ifc: 'IfcLightFixture', group: 'Electrical', chosen: true }),
  family({ id: 'balloons', n: 'Cluster of balloons on a weight', size: '900', l: 900, w: 700, h: 1900, make: balloons, kg: .3, ifc: 'IfcFurnishingElement', chosen: true }),
  desk,
];
export default launch;
