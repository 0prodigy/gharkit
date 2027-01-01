// Bolts, nuts, screws, nails, anchors, hinges and door fittings.
import { prism, lathe, cyl, ring, box, at, put, spin, shift, regular, rounded, rect, circle } from '../shapes.js';

const BOLT = { std: 'IS 1364 (Part 1):2002, Table 1', url: 'https://law.resource.org/pub/in/bis/S01/is.1364.1.2002.pdf', sure: 'standard' };
const NUT = { std: 'IS 1364 (Part 3):2002, Table 1', url: 'https://law.resource.org/pub/in/bis/S01/is.1364.3.2002.pdf', sure: 'standard' };
const WASH = { std: 'IS 2016:1967, Table 2 (punched, type A)', url: 'https://law.resource.org/pub/in/bis/S01/is.2016.1967.pdf', sure: 'standard' };
const TRADE = { std: 'Common trade size', sure: 'typical' };
// d: [across flats, head height, nut height (max), washer hole, washer outside, washer thickness]
const HEX = { 6: [10, 4, 5.2, 6.6, 12.5, 1.6], 8: [13, 5.3, 6.8, 9, 17, 1.6], 10: [16, 6.4, 8.4, 11, 21, 2], 12: [18, 7.5, 10.8, 14, 24, 2.5], 16: [24, 10, 14.8, 18, 30, 3.15], 20: [30, 12.5, 18, 22, 37, 3.15] };
const LENGTHS = { 6: [30, 40, 50], 8: [40, 50, 60, 80], 10: [40, 50, 60, 80, 100], 12: [50, 60, 80, 100, 120], 16: [65, 80, 100, 120, 150], 20: [80, 100, 120, 150] };
const each = (o, fn) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => fn(+k, v)));
const countersunk = (d, l, head, mat) => lathe([[0, 0], [d * .12, 0], [d / 2, d * 1.1], [d / 2, l - head * .3], [head / 2, l - .3], [head / 2, l], [0, l]], mat, 24);

export default [
  { id: 'hex-bolt', n: 'Hexagon head bolt', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'BOLT', src: BOLT, note: 'The thread is not modelled; its size is in the name.',
    fixed: ['d'], cut: ['l'], sizes: each(LENGTHS, (d, ls) => ls.map((l) => [`M${d}x${l}`, { d, l }])),
    make: ({ d, l }) => { const [s, k] = HEX[d]; return [prism(regular(s, 6), k, 'zinc'), at(lathe([[0, 0], [d / 2, 0], [d / 2, l - d * .1], [d * .4, l], [0, l]], 'zinc'), 0, 0, k)]; } },
  { id: 'hex-nut', n: 'Hexagon nut', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'USERDEFINED', src: NUT, fixed: ['d'], sizes: each(HEX, (d) => [[`M${d}`, { d }]]), make: ({ d }) => [prism(regular(HEX[d][0], 6), HEX[d][2], 'zinc', [circle(d)])] },
  { id: 'washer', n: 'Plain washer', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'USERDEFINED', src: WASH, fixed: ['d'], sizes: each(HEX, (d) => [[`M${d}`, { d }]]), make: ({ d }) => { const [, , , hole, out, t] = HEX[d]; return [ring(out, hole, t, 'zinc')]; } },
  { id: 'threaded-rod', n: 'Threaded rod', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'USERDEFINED', src: TRADE, cut: ['l'], sizes: { 'M8x1000': { d: 8, l: 1000 }, 'M10x1000': { d: 10, l: 1000 }, 'M12x1000': { d: 12, l: 1000 } }, make: ({ d, l }) => [cyl(d, l, 'zinc')] },
  { id: 'wood-screw', n: 'Countersunk wood screw', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'SCREW', src: TRADE, sizes: Object.fromEntries([[3.5, 16], [3.5, 25], [4, 30], [4, 40], [5, 50], [5, 75]].map(([d, l]) => [`${d}x${l}`, { d, l }])), make: ({ d, l }) => [countersunk(d, l, d * 2, 'zinc')] },
  { id: 'drywall-screw', n: 'Black board screw', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'SCREW', src: TRADE, sizes: { '3.5x25': { d: 3.5, l: 25 }, '3.5x35': { d: 3.5, l: 35 } }, make: ({ d, l }) => [countersunk(d, l, 8, 'black')] },
  { id: 'wire-nail', n: 'Wire nail', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'NAIL', src: TRADE, sizes: Object.fromEntries([[2, 25], [2.5, 40], [3.15, 65], [4, 75], [4, 100]].map(([d, l]) => [`${d}x${l}`, { d, l }])), make: ({ d, l }) => [lathe([[0, 0], [d / 2, d * 1.5], [d / 2, l - d * .4], [d * 1.1, l - d * .4], [d * 1.1, l], [0, l]], 'steel', 16)] },
  { id: 'wall-plug', n: 'Plastic wall plug', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'USERDEFINED', src: TRADE, sizes: { '6x30': { d: 6, l: 30 }, '8x40': { d: 8, l: 40 }, '10x50': { d: 10, l: 50 } }, make: ({ d, l }) => [ring(d, d * .5, l, 'plastic')] },
  { id: 'anchor-bolt', n: 'Expansion anchor bolt', group: 'Fixings', ifc: 'IfcMechanicalFastener', type: 'ANCHORBOLT', src: TRADE, fixed: ['d'], sizes: { 'M8x65': { d: 8, l: 65 }, 'M10x75': { d: 10, l: 75 }, 'M12x100': { d: 12, l: 100 } },
    make: ({ d, l }) => { const [s, , m] = HEX[d]; return [cyl(d, l, 'zinc'), ring(d * 1.5, d, l * .6, 'zinc'), at(prism(regular(s, 6), m, 'zinc', [circle(d)]), 0, 0, l * .82)]; } },
  { id: 'butt-hinge', n: 'Butt hinge', group: 'Door fittings', ifc: 'IfcDiscreteAccessory', src: TRADE, sizes: { 75: { l: 75, w: 32, t: 2 }, 100: { l: 100, w: 38, t: 2.5 }, 125: { l: 125, w: 40, t: 3 } }, needs: ({ l }) => [['wood-screw/4x30', l > 80 ? 8 : 6]],
    make: ({ l, w, t }) => { const holes = [.18, .5, .82].map((k, i) => circle(4.5, l * k, w * (i === 1 ? .7 : .4), 16)), leaf = (s) => put(prism(rect(l, w - t * 1.5, l / 2, (w + t * 1.5) / 2), t, 'stainless', holes), spin('y', -90), s < 0 ? spin('z', 180) : shift(), shift(0, 0, 0)); return [at(put(leaf(1), spin('z', -90)), 0, 0, 0), at(put(leaf(-1), spin('z', -90)), 0, 0, 0), cyl(t * 2.6, l, 'stainless')]; } },
  { id: 'tower-bolt', n: 'Tower bolt', group: 'Door fittings', ifc: 'IfcDiscreteAccessory', src: TRADE, sizes: { 150: { l: 150 }, 200: { l: 200 }, 300: { l: 300 } }, needs: () => [['wood-screw/3.5x16', 6]],
    make: ({ l }) => [box(32, 2, l, 'stainless', 0, 1), put(cyl(10, l * 1.02, 'stainless'), shift(0, -7, l * .06)), ...[.15, .5, .85].map((k) => box(22, 14, 12, 'stainless', 0, -7, l * k - 6))] },
  { id: 'lever-handle', n: 'Lever handle on plate', group: 'Door fittings', ifc: 'IfcDiscreteAccessory', src: TRADE, sizes: { 200: { l: 200 } }, needs: () => [['wood-screw/3.5x25', 4]],
    make: ({ l }) => [put(prism(rounded(40, l, 8), 4, 'stainless'), spin('x', 90)), put(cyl(18, 45, 'stainless'), spin('x', 90), shift(0, -4, 30)), put(cyl(16, 120, 'stainless'), spin('y', 90), shift(-9, -45, 30))] },
  { id: 'mortise-lock', n: 'Mortise lock body', group: 'Door fittings', ifc: 'IfcDiscreteAccessory', src: TRADE, sizes: { 65: { w: 65 } }, needs: () => [['wood-screw/3.5x25', 2]], make: ({ w }) => [box(w, 14, 160, 'steel', w / 2), box(3, 22, 230, 'stainless', -1.5, 0, -35), box(14, 10, 24, 'stainless', -10, 0, 100)] },
  { id: 'l-bracket', n: 'Angle bracket', group: 'Fixings', ifc: 'IfcDiscreteAccessory', type: 'BRACKET', src: TRADE, sizes: { 50: { l: 50 }, 75: { l: 75 }, 100: { l: 100 } }, needs: () => [['wood-screw/4x30', 4]], make: ({ l }) => [put(prism([[0, 0], [l, 0], [l, 3], [3, 3], [3, l], [0, l]], 20, 'zinc'), spin('x', 90))] },
];
