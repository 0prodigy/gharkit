// One door to every format: write('ifc', parts) gives { name, type, bytes }.
import { glb, usdz, obj, stl, threemf } from './mesh.js';
import { dxf, dxfViews, svg, csv, json } from './lines.js';
import { step } from './step.js';
import { ifc } from './ifc.js';
import { bytes } from './zip.js';

const F = (n, ext, type, opens, make) => Object.freeze({ n, ext, type, opens, make });
export const FORMATS = Object.freeze({
  ifc: F('IFC4 building model', 'ifc', 'application/x-step', 'Revit, ArchiCAD, Tekla, SketchUp Pro, Blender with Bonsai', ifc),
  step: F('STEP solid model', 'step', 'application/step', 'FreeCAD, Fusion, SolidWorks, Rhino, AutoCAD', step),
  dxf: F('3D DXF', 'dxf', 'image/vnd.dxf', 'AutoCAD, SketchUp Pro, Rhino, BricsCAD', dxf),
  dxf2d: F('DXF drawing: top, front and side', '2d.dxf', 'image/vnd.dxf', 'AutoCAD, LibreCAD, laser and CNC shops', dxfViews),
  glb: F('GLB for the web and games', 'glb', 'model/gltf-binary', 'web pages, Android, Blender, SketchUp, Unity, Unreal', glb),
  usdz: F('USDZ for iPhone and iPad', 'usdz', 'model/vnd.usdz+zip', 'iPhone and iPad: see it in the room', usdz),
  obj: F('OBJ with materials, zipped', 'obj.zip', 'application/zip', '3ds Max, Maya, Blender, almost anything', obj),
  '3mf': F('3MF for 3D printing', '3mf', 'model/3mf', 'Bambu Studio, PrusaSlicer, Cura, Windows', threemf),
  stl: F('STL for 3D printing', 'stl', 'model/stl', 'every 3D printer program; no colours', stl),
  svg: F('SVG drawing: top, front and side', 'svg', 'image/svg+xml', 'browsers, Figma, Illustrator, print', svg),
  csv: F('Parts list for a spreadsheet', 'csv', 'text/csv', 'Excel, Google Sheets, Tally import', csv),
  json: F('JSON with every size', 'json', 'application/json', 'your own programs', json),
});
/** parts: from make() or houseParts(). title names the file and the model. when: an ISO time, to repeat a file exactly. */
export function write(format, parts, { title = parts.length === 1 ? parts[0].n : 'House', when = new Date().toISOString().slice(0, 19) } = {}) {
  const f = FORMATS[format];
  if (!f) throw new RangeError(`There is no format called ${format}. Choose from ${Object.keys(FORMATS).join(', ')}.`);
  const ours = parts.filter((p) => !p.only || p.only === format); // rooms go to the building file only
  if (!ours.length) throw new RangeError('There is nothing to write.');
  return { name: `${title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'part'}.${f.ext}`, type: f.type, bytes: bytes(f.make(ours, title, when)) };
}
