import test from 'node:test';
import assert from 'node:assert/strict';
import { findMaterial, materialOf, materials } from '../src/surfaces/index.js';

test('every material has its own id, a colour, a place and a true size', () => {
  assert.equal(new Set(materials.map(({ id }) => id)).size, materials.length);
  for (const { id, hex, places, recipe } of materials) {
    assert.match(hex, /^#[0-9a-f]{6}$/, id);
    assert.ok(places.length > 0, id);
    assert.ok(recipe.mm.every((mm) => mm >= 200 && mm <= 3200), id);
    // The pattern closes only when whole tiles fill the repeat.
    if (recipe.tile) assert.ok(recipe.mm.every((mm, k) => Math.abs((mm / recipe.tile.mm[k]) % 1) < 1e-9), id);
  }
});
test('words find a material, and a bare colour finds none', () => {
  assert.equal(findMaterial('walnut veneer', ['cabinet'])?.id, 'veneer-walnut');
  assert.equal(findMaterial('italian marble', ['floor'])?.id, 'marble-statuario');
  assert.equal(findMaterial('white', ['wall', 'floor']), null);
  assert.equal(materialOf('nothing'), undefined);
});
