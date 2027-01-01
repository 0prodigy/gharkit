#!/usr/bin/env node
// gharkit list [words]            the parts whose name holds these words
// gharkit make door/900x2100 ifc  one part to a file; own sizes: gharkit make door ifc l=820 h=2050
// gharkit house plan.json ifc     a whole house from a plan file
import { readFileSync, writeFileSync } from 'node:fs';
import { search, make, write, houseParts, FORMATS } from '../src/index.js';

const [cmd, a, b, ...rest] = process.argv.slice(2), say = (s) => process.stdout.write(`${s}\n`);
const save = (parts, title) => { const f = write(b || 'ifc', parts, title ? { title } : {}); writeFileSync(f.name, f.bytes, { flag: 'wx' }); say(`${f.name}, ${Math.ceil(f.bytes.length / 1024)} KB. Opens in: ${FORMATS[b || 'ifc'].opens}.`); };
try {
  if (cmd === 'list') search([a, b, ...rest].filter(Boolean).join(' ')).forEach((p) => say(`${p.id.padEnd(34)} ${p.n}${p.sure === 'standard' ? '  [standard]' : ''}`));
  else if (cmd === 'make' && a) save([make(a, Object.fromEntries(rest.map((x) => { const [k, v] = x.split('='); return [k, +v]; })))]);
  else if (cmd === 'house' && a) save(houseParts(JSON.parse(readFileSync(a, 'utf8'))), 'House');
  else say(`gharkit list [words] | make PART FORMAT [l=.. w=.. h=..] | house PLAN.json FORMAT\nFormats: ${Object.keys(FORMATS).join(', ')}`);
} catch (e) { process.stderr.write(`${e.code === 'EEXIST' ? `${e.path} is already there. Move it first.` : e.message}\n`); process.exit(1); }
