// Writes the first size of every family, and a whole sample house, in every 3D format, with the volume each file should hold.
// Then tools/check.py opens each file with a reader that is not ours.   node tools/check.mjs [folder] [plan.json]
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { FAMILIES, make, write, houseParts, FORMATS } from '../src/index.js';
import { meshVolume, volume, bounds } from '../src/shapes.js';

const out = process.argv[2] || 'out/check'; mkdirSync(out, { recursive: true });
const sets = FAMILIES.map((f) => [f.id, [make(f.id)]]);
if (process.argv[3]) sets.push(['house', houseParts(JSON.parse(readFileSync(process.argv[3], 'utf8')))]);
const want = {};
sets.forEach(([name, parts]) => {
  const solid = parts.filter((p) => !p.only), all = solid.flatMap((p) => p.solids); want[name] = { mesh: all.reduce((z, s) => z + meshVolume(s), 0), exact: all.reduce((z, s) => z + volume(s), 0), solids: all.length, items: solid.length, boxes: solid.map((p) => { const b = bounds(p.solids); return [...b.lo, ...b.hi]; }) };
  Object.keys(FORMATS).forEach((k) => writeFileSync(`${out}/${name}.${FORMATS[k].ext}`, write(k, parts, { title: name, when: '2026-12-27T00:00:00' }).bytes));
});
writeFileSync(`${out}/want.json`, JSON.stringify(want));
process.stdout.write(`${sets.length} sets in ${Object.keys(FORMATS).length} formats, in ${out}\n`);
