// STEP AP214: every part a closed solid with flat faces, for CAD programs. A curve is written as SEG flat strips.
import { faces, normal, unit, sub } from '../shapes.js';
import { MATERIALS } from '../materials.js';

const f = (v) => { const s = String(+v.toFixed(6)); return s.includes('.') || s.includes('e') ? s : `${s}.`; }, pt = (p) => `(${p.map(f).join(',')})`;
const text = (s) => `'${String(s).replace(/[^\x20-\x7e]/g, ' ').replace(/'/g, "''").replace(/\\/g, '/')}'`;
export function step(items, title, when) {
  const L = [], add = (s) => { L.push(`#${L.length + 1}=${s};`); return `#${L.length}`; };
  const app = add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')"); add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);
  const mm = add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), rad = add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), sr = add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())'), tol = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-03),${mm},'distance_accuracy_value','')`);
  const ctx = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${tol}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${rad},${sr}))REPRESENTATION_CONTEXT('',''))`), pctx = add(`PRODUCT_CONTEXT('',${app},'mechanical')`), dctx = add(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`), axis = add(`AXIS2_PLACEMENT_3D('',${add("CARTESIAN_POINT('',(0.,0.,0.))")},${add("DIRECTION('',(0.,0.,1.))")},${add("DIRECTION('',(1.,0.,0.))")})`);
  const looks = new Map(), styled = [], style = (k) => { if (!looks.has(k)) { const c = [1, 3, 5].map((i) => parseInt(MATERIALS[k].colour.slice(i, i + 2), 16) / 255); looks.set(k, add(`PRESENTATION_STYLE_ASSIGNMENT((${add(`SURFACE_STYLE_USAGE(.BOTH.,${add(`SURFACE_SIDE_STYLE('',(${add(`SURFACE_STYLE_FILL_AREA(${add(`FILL_AREA_STYLE('',(${add(`FILL_AREA_STYLE_COLOUR('',${add(`COLOUR_RGB('',${c.map(f).join(',')})`)})`)}))`)})`)}))`)})`)}))`)); } return looks.get(k); };
  const solid = (s) => {
    const pts = new Map(), sides = new Map(), key = (p) => p.map((v) => Math.round(v * 1e4)).join();
    const corner = (p) => { const k = key(p); if (!pts.has(k)) { const c = add(`CARTESIAN_POINT('',${pt(p)})`); pts.set(k, { p, c, v: add(`VERTEX_POINT('',${c})`), k }); } return pts.get(k); };
    const edge = (a, b) => { const flip = a.k > b.k, [s0, s1] = flip ? [b, a] : [a, b], k = `${s0.k}|${s1.k}`; if (!sides.has(k)) sides.set(k, add(`EDGE_CURVE('',${s0.v},${s1.v},${add(`LINE('',${s0.c},${add(`VECTOR('',${add(`DIRECTION('',${pt(unit(sub(s1.p, s0.p)))})`)},1.)`)})`)},.T.)`)); return add(`ORIENTED_EDGE('',*,*,${sides.get(k)},${flip ? '.F.' : '.T.'})`); };
    const loop = (l) => { const c = l.map(corner).filter((x, i, all) => x.k !== all[(i + 1) % all.length].k); return add(`EDGE_LOOP('',(${c.map((x, i) => edge(x, c[(i + 1) % c.length])).join(',')}))`); };
    const shell = faces(s).map((q) => { const n = normal(q.outer), o = q.outer[0], plane = add(`PLANE('',${add(`AXIS2_PLACEMENT_3D('',${corner(o).c},${add(`DIRECTION('',${pt(n)})`)},${add(`DIRECTION('',${pt(unit(sub(q.outer[1], o)))})`)})`)})`); return add(`ADVANCED_FACE('',(${[add(`FACE_OUTER_BOUND('',${loop(q.outer)},.T.)`), ...q.holes.map((h) => add(`FACE_BOUND('',${loop(h)},.T.)`))].join(',')}),${plane},.T.)`); });
    const body = add(`MANIFOLD_SOLID_BREP(${text(MATERIALS[s.mat].n)},${add(`CLOSED_SHELL('',(${shell.join(',')}))`)})`); styled.push(add(`STYLED_ITEM('',(${style(s.mat)}),${body})`)); return body;
  };
  items.forEach((it, i) => {
    const shape = add(`ADVANCED_BREP_SHAPE_REPRESENTATION(${text(it.n)},(${[axis, ...it.solids.map(solid)].join(',')}),${ctx})`), prod = add(`PRODUCT(${text(`${it.id || 'item'} ${i + 1}`)},${text(it.n)},'',(${pctx}))`); add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part','',(${prod}))`);
    const def = add(`PRODUCT_DEFINITION('design','',${add(`PRODUCT_DEFINITION_FORMATION('','',${prod})`)},${dctx})`); add(`SHAPE_DEFINITION_REPRESENTATION(${add(`PRODUCT_DEFINITION_SHAPE('','',${def})`)},${shape})`);
  });
  add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${styled.join(',')}),${ctx})`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((${text(title)}),'2;1');\nFILE_NAME(${text(`${title}.step`)},'${when}',(''),(''),'gharkit','gharkit','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
