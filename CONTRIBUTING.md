# Add a part or a material

1. **A part** is one entry in `src/parts/`: an id, sizes in millimetres, where the sizes come from, and a function that returns closed solids. Copy a near one.
2. **A material** is one entry in `src/surfaces/library.ts`: colour, grain or vein, tile and joint, and how rough it is. Look at it in `docs/materials.html`.
3. Run `npm run build` and `npm test`.

**Sizes need a source.** `standard` names a published table and links to it. `typical` is a common trade size. Without either, leave it out.

**No brands.** No maker's product, logo, photo or file, and nothing traced from one. Generic shapes only.

**Your right to give it.** By sending a change you say that it is your own work and that it goes under the MIT licence.
