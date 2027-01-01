// IFC4 for building programs (Revit, ArchiCAD, Bonsai, Tekla): true swept solids, floors, walls with their openings, the
// door or window that fills each one, materials, sizes and where each size comes from.
import { ID, volume, bounds } from '../shapes.js';
import { MATERIALS } from '../materials.js';

const f = (v) => { const s = String(+v.toFixed(6)); return s.includes('.') || s.includes('e') ? s : `${s}.`; }, pt = (p) => `(${p.map(f).join(',')})`;
const text = (s) => `'${[...String(s)].map((c) => (c === "'" ? "''" : c === '\\' ? '\\\\' : c >= ' ' && c <= '~' ? c : `\\X2\\${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}\\X0\\`)).join('')}'`;
const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
/** The same thing gets the same id every time, so a second export updates a model instead of doubling it. */
export function guid(seed) { let a = 0x811c9dc5, b = 0x1b873593; const out = []; for (let i = 0; i < 22; i++) { for (const c of `${seed}#${i}`) { a = Math.imul(a ^ c.charCodeAt(0), 0x01000193) >>> 0; b = Math.imul(b + c.charCodeAt(0) ^ (b >>> 13), 0x5bd1e995) >>> 0; } out.push(B64[((a ^ b) >>> 7) % (i ? 64 : 4)]); } return out.join(''); }
const TYPED = new Set(['IfcMechanicalFastener', 'IfcDiscreteAccessory', 'IfcFooting', 'IfcColumn', 'IfcBeam', 'IfcMember', 'IfcStair', 'IfcSlab', 'IfcWall', 'IfcCovering', 'IfcRailing', 'IfcPipeSegment', 'IfcPipeFitting', 'IfcWasteTerminal', 'IfcValve', 'IfcSanitaryTerminal', 'IfcTank', 'IfcCableCarrierSegment', 'IfcJunctionBox', 'IfcSwitchingDevice', 'IfcProtectiveDevice', 'IfcElectricDistributionBoard', 'IfcLightFixture', 'IfcFan', 'IfcUnitaryEquipment', 'IfcSolarDevice', 'IfcFurniture', 'IfcOutlet', 'IfcElectricAppliance', 'IfcPlate', 'IfcBuildingElementPart', 'IfcBuildingElementProxy']);

const own2 = (it, k) => (it.base ? bounds(it.base).size[k] : it.size[k]); // a door's width, whichever way its wall runs

export function ifc(items, title, when) {
  const L = [], add = (s) => { L.push(`#${L.length + 1}=${s};`); return `#${L.length}`; }, seen = new Map();
  const dir = (d) => { const k = `d${d}`; if (!seen.has(k)) seen.set(k, add(`IFCDIRECTION(${pt(d)})`)); return seen.get(k); }, point = (p) => add(`IFCCARTESIANPOINT(${pt(p)})`), zero = point([0, 0, 0]);
  const place = (m) => (m.every((v, i) => Math.abs(v - ID[i]) < 1e-12) ? add(`IFCAXIS2PLACEMENT3D(${zero},$,$)`) : add(`IFCAXIS2PLACEMENT3D(${point([m[3], m[7], m[11]])},${dir([m[2], m[6], m[10]])},${dir([m[0], m[4], m[8]])})`));
  const stamp = Math.floor(Date.parse(when) / 1000), org = add(`IFCORGANIZATION($,'gharkit',$,$,$)`), who = add(`IFCPERSONANDORGANIZATION(${add("IFCPERSON($,'gharkit',$,$,$,$,$,$)")},${org},$)`), own = add(`IFCOWNERHISTORY(${who},${add(`IFCAPPLICATION(${org},'0.1','gharkit','gharkit')`)},$,$,$,$,$,${stamp})`);
  const units = add(`IFCUNITASSIGNMENT((${[add('IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)'), add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'), add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'), add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)'), add('IFCSIUNIT(*,.MASSUNIT.,.KILO.,.GRAM.)')].join(',')}))`);
  const world = place(ID), ctx = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${world},$)`), body = add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`);
  const root = (kind, seed, name, rest) => add(`${kind}('${guid(`${title}|${seed}`)}',${own},${name === null ? '$' : text(name)},${rest})`), local = (m, up = '$') => add(`IFCLOCALPLACEMENT(${up},${place(m)})`);
  const project = root('IFCPROJECT', 'project', title, `$,$,$,$,(${ctx}),${units}`), sitePlace = local(ID), site = root('IFCSITE', 'site', 'Site', `$,$,${sitePlace},$,$,.ELEMENT.,$,$,$,$,$`), houseAt = local(ID, sitePlace), building = root('IFCBUILDING', 'building', title, `$,$,${houseAt},$,$,.ELEMENT.,$,$,$`);
  root('IFCRELAGGREGATES', 'r1', null, `$,${project},(${site})`); root('IFCRELAGGREGATES', 'r2', null, `$,${site},(${building})`);
  const levels = new Map(); items.forEach((i) => { const s = i.storey || { n: 'Parts', z: 0 }; if (!levels.has(s.n)) { const at = local([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, s.z], houseAt); levels.set(s.n, { at, z: s.z, id: root('IFCBUILDINGSTOREY', `storey ${s.n}`, s.n, `$,$,${at},$,$,.ELEMENT.,${f(s.z)}`), members: [] }); } });
  root('IFCRELAGGREGATES', 'r3', null, `$,${building},(${[...levels.values()].map((l) => l.id).join(',')})`);
  const looks = new Map(), look = (k) => { if (!looks.has(k)) { const m = MATERIALS[k], c = [1, 3, 5].map((i) => parseInt(m.colour.slice(i, i + 2), 16) / 255), rgb = add(`IFCCOLOURRGB($,${c.map(f).join(',')})`), sh = add(`IFCSURFACESTYLERENDERING(${rgb},${f(1 - m.opacity)},$,$,$,$,IFCNORMALISEDRATIOMEASURE(${f(m.metal)}),IFCSPECULARROUGHNESS(${f(m.rough)}),.NOTDEFINED.)`); looks.set(k, { style: add(`IFCSURFACESTYLE(${text(m.n)},.BOTH.,(${sh}))`), mat: add(`IFCMATERIAL(${text(m.n)},$,$)`), used: [] }); } return looks.get(k); };
  const line = (p) => { const c = p.map((q) => add(`IFCCARTESIANPOINT(${pt(q)})`)); return add(`IFCPOLYLINE((${[...c, c[0]].join(',')}))`); };
  const shape = (s, drop) => { // drop: storey height, taken off because the storey's own placement adds it
    const m = [...s.m]; m[11] -= drop; let g;
    if (s.k === 'prism') g = add(`IFCEXTRUDEDAREASOLID(${s.holes.length ? add(`IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${line(s.outline)},(${s.holes.map(line).join(',')}))`) : add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${line(s.outline)})`)},${place(m)},${dir([0, 0, 1])},${f(s.h)})`);
    else if (s.k === 'lathe') { const t = [m[0], m[2], -m[1], m[3], m[4], m[6], -m[5], m[7], m[8], m[10], -m[9], m[11]]; g = add(`IFCREVOLVEDAREASOLID(${add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${line(s.profile)})`)},${place(t)},${add(`IFCAXIS1PLACEMENT(${zero},${dir([0, 1, 0])})`)},${f(2 * Math.PI)})`); } // profile stands in x, y; the axis is y
    else { const c = s.path.map(([x, y, z]) => point([m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]])); g = add(`IFCSWEPTDISKSOLID(${add(`IFCPOLYLINE((${c.join(',')}))`)},${f(s.d / 2)},${s.inner ? f(s.inner / 2) : '$'},$,$)`); }
    add(`IFCSTYLEDITEM(${g},(${look(s.mat).style}),$)`); return { g, kind: s.k === 'tube' ? 'AdvancedSweptSolid' : 'SweptSolid' };
  };
  const product = (list) => { const kinds = new Set(list.map((x) => x.kind)); return add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${body},'Body','${kinds.size > 1 ? 'SolidModel' : list[0].kind}',(${list.map((x) => x.g).join(',')}))`)}))`); }; // one Body, whatever it is made of
  const ids = [], count = new Map();
  const set = (kind, seed, name, facts, id) => { if (facts.length) root('IFCRELDEFINESBYPROPERTIES', `rel ${name} ${seed}`, null, `$,(${id}),${root(kind, `${name} ${seed}`, name, `$,${kind === 'IFCELEMENTQUANTITY' ? '$,' : ''}(${facts.join(',')})`)}`); };
  const prop = (n, v) => add(`IFCPROPERTYSINGLEVALUE(${text(n)},$,${v},$)`), qty = (kind, n, v) => add(`IFCQUANTITY${kind}(${text(n)},$,$,${f(v)},$)`), types = new Map(), rooms = new Map();
  items.forEach((it, i) => {
    const level = levels.get((it.storey || { n: 'Parts' }).n), n = (count.get(it.id + it.n) || 0) + 1; count.set(it.id + it.n, n); const seed = `${it.key || `${it.id}|${it.n}|${n}`}`;
    const cls = it.ifc || 'IfcBuildingElementProxy', spot = it.m ? it.m.map((v, k) => (k === 11 ? v - level.z : v)) : ID, at = local(spot, level.at), rep = product((it.base || it.whole || it.solids).map((s) => shape(s, it.m ? 0 : level.z)));
    if (cls === 'IfcSpace') { // a room: its name, floor area and height
      const id = root('IFCSPACE', `item ${seed}`, it.n, `$,$,${at},${rep},${text(it.n)},.ELEMENT.,.${it.outside ? 'EXTERNAL' : 'INTERNAL'}.,$`), s = it.solids[0], v = volume(s); rooms.set(level, [...(rooms.get(level) || []), id]);
      set('IFCELEMENTQUANTITY', seed, 'Qto_SpaceBaseQuantities', [qty('AREA', 'NetFloorArea', v / s.h / 1e6), qty('LENGTH', 'Height', s.h), qty('VOLUME', 'NetVolume', v / 1e9)], id); set('IFCPROPERTYSET', seed, 'Pset_SpaceCommon', [prop('IsExternal', it.outside ? 'IFCBOOLEAN(.T.)' : 'IFCBOOLEAN(.F.)')], id); return;
    }
    const kind = cls === 'IfcDoor' ? (it.type === 'GATE' ? 'GATE' : 'DOOR') : cls === 'IfcWindow' ? 'WINDOW' : it.type || null, swing = it.operation || 'NOTDEFINED', head = `$,${text(it.n.split(',')[0])},${at},${rep},${text(it.id || '')}`;
    const extra = cls === 'IfcDoor' ? `,${f(it.size[2])},${f(own2(it, 0))},.${kind}.,.${swing}.,$` : cls === 'IfcWindow' ? `,${f(it.size[2])},${f(own2(it, 0))},.WINDOW.,.NOTDEFINED.,$` : cls === 'IfcReinforcingBar' ? `,$,$,$,$,.NOTDEFINED.,$` : cls === 'IfcMechanicalFastener' ? `,$,$,${kind && kind !== 'USERDEFINED' ? `.${kind}.` : '.NOTDEFINED.'}` : TYPED.has(cls) ? `,${kind ? `.${kind}.` : '$'}` : '';
    const id = root(cls.toUpperCase(), `item ${seed}`, it.n, `${head}${extra}`); ids[i] = id; level.members.push({ i, id });
    new Set(it.solids.map((s) => s.mat)).forEach((k) => look(k).used.push(id));
    const t = `${cls}|${it.n}`; if (!types.has(t)) types.set(t, { cls, n: it.n, kind, swing, list: [] }); types.get(t).list.push(id);
    set('IFCPROPERTYSET', seed, 'Gharkit', [['Part', it.id], ['Size from', it.source?.std], ['Size checked against', it.source?.sure === 'standard' ? 'a published standard' : it.source ? 'nothing: confirm with the maker or engineer' : null], ['Note', it.note], ['Mass from', it.massFrom]].filter(([, v]) => v).map(([k, v]) => prop(k, `IFCTEXT(${text(v)})`)).concat(it.massKg ? [prop('Mass', `IFCMASSMEASURE(${f(it.massKg)})`)] : []), id);
    const common = { IfcWall: 'Pset_WallCommon', IfcDoor: 'Pset_DoorCommon', IfcWindow: 'Pset_WindowCommon', IfcSlab: 'Pset_SlabCommon' }[cls];
    if (common && (it.outside !== undefined || cls === 'IfcSlab')) set('IFCPROPERTYSET', seed, common, [prop('IsExternal', it.outside || it.type === 'ROOF' ? 'IFCBOOLEAN(.T.)' : 'IFCBOOLEAN(.F.)')], id); // whether a wall bears load is the engineer's to say, so it is left out
    if (it.wall) { const { l, h, t: thick } = it.wall, net = it.solids.reduce((z, s) => z + volume(s), 0); set('IFCELEMENTQUANTITY', seed, 'Qto_WallBaseQuantities', [qty('LENGTH', 'Length', l), qty('LENGTH', 'Height', h), qty('LENGTH', 'Width', thick), qty('AREA', 'GrossSideArea', l * h / 1e6), qty('AREA', 'NetSideArea', net / thick / 1e6), qty('VOLUME', 'GrossVolume', l * h * thick / 1e9), qty('VOLUME', 'NetVolume', net / 1e9)], id); }
    if (cls === 'IfcSlab') { const s = it.solids[0], v = volume(s); set('IFCELEMENTQUANTITY', seed, 'Qto_SlabBaseQuantities', [qty('LENGTH', 'Depth', s.h), qty('AREA', 'NetArea', v / s.h / 1e6), qty('VOLUME', 'NetVolume', v / 1e9)], id); }
    if (cls === 'IfcDoor' || cls === 'IfcWindow') set('IFCELEMENTQUANTITY', seed, cls === 'IfcDoor' ? 'Qto_DoorBaseQuantities' : 'Qto_WindowBaseQuantities', [qty('LENGTH', 'Width', own2(it, 0)), qty('LENGTH', 'Height', it.size[2]), qty('AREA', 'Area', own2(it, 0) * it.size[2] / 1e6)], id);
  });
  rooms.forEach((list, level) => root('IFCRELAGGREGATES', `rooms ${level.z}`, null, `$,${level.id},(${list.join(',')})`));
  types.forEach((t, k) => { // one type for each kind and size, as a schedule expects
    if (t.cls === 'IfcBuildingElementProxy' && !t.n) return;
    const p = `.${t.kind || 'NOTDEFINED'}.`, tail = t.cls === 'IfcDoor' ? `${p},.${t.swing}.,$,$` : t.cls === 'IfcWindow' ? `${p},.NOTDEFINED.,$,$` : t.cls === 'IfcFurniture' ? `.NOTDEFINED.,${p}` : t.cls === 'IfcMechanicalFastener' ? `${p},$,$` : t.cls === 'IfcReinforcingBar' ? `${p},$,$,$,$,$,$` : TYPED.has(t.cls) ? p : '', id = root(`${t.cls.toUpperCase()}TYPE`, `type ${k}`, t.n, `$,$,$,$,$,${text(t.n.split(',')[0])}${tail ? `,${tail}` : ''}`);
    root('IFCRELDEFINESBYTYPE', `is ${k}`, null, `$,(${t.list.join(',')}),${id}`);
  });
  items.forEach((it, i) => (it.openings || []).forEach((o, k) => { // the hole is its own thing, so a designer can move the window
    const level = levels.get(it.storey.n), seed = `${it.key || it.n} opening ${k}`, hole = root('IFCOPENINGELEMENT', seed, `Opening ${k + 1}`, `$,$,${local(ID, level.at)},${product([shape(o.solid, level.z)])},$,.OPENING.`); root('IFCRELVOIDSELEMENT', `v ${seed}`, null, `$,${ids[i]},${hole}`);
    const fill = items.findIndex((x) => x.key && x.key === o.fill); if (fill >= 0) root('IFCRELFILLSELEMENT', `f ${seed}`, null, `$,${hole},${ids[fill]}`);
  }));
  levels.forEach((l, n) => { if (l.members.length) root('IFCRELCONTAINEDINSPATIALSTRUCTURE', `c ${n}`, null, `$,(${l.members.map((m) => m.id).join(',')}),${l.id}`); });
  const multi = new Map(); looks.forEach((l, k) => new Set(l.used).forEach((id) => multi.set(id, [...(multi.get(id) || []), k])));
  const groups = new Map(); multi.forEach((ks, id) => { const g = ks.join(); groups.set(g, [...(groups.get(g) || []), id]); });
  groups.forEach((list, g) => { const ks = g.split(','); root('IFCRELASSOCIATESMATERIAL', `m ${g}`, null, `$,(${list.join(',')}),${ks.length === 1 ? looks.get(ks[0]).mat : add(`IFCMATERIALCONSTITUENTSET($,$,(${ks.map((k) => add(`IFCMATERIALCONSTITUENT(${text(MATERIALS[k].n)},$,${looks.get(k).mat},$,$)`)).join(',')}))`)}`); });
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [DesignTransferView]'),'2;1');\nFILE_NAME(${text(`${title}.ifc`)},'${when}',(''),(''),'gharkit','gharkit','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
