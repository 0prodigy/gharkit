# Gharkit

The parts of a house, from a bolt to a staircase, as 3D at real sizes, 63 building materials drawn by code, and a whole house from a plan. One description of each part is written to twelve formats, so the formats cannot disagree. MIT licence.

![Parts](docs/parts.png)

    node tools/cli.mjs list hinge
    node tools/cli.mjs make door/900x2100 ifc
    node tools/cli.mjs make door step l=820
    node tools/cli.mjs house test/house.json ifc

    npm install github:0prodigy/gharkit

In code: `import { make, search, takeoff, houseParts, write } from 'gharkit'`, then `write('ifc', [make('hex-bolt/M12x80')])`. It runs in a browser and in Node, with one dependency (earcut, ISC).

## Materials

![Materials](docs/materials.png)

Veneer, laminate, acrylic, lacquer, fluted and slatted panels, PVC, marble, granite, quartz, four kinds of tile, poured floors, terrazzo, plaster and brick. Each one is a recipe in millimetres, not a photo: no file to fetch, no seam, and a new one is a few lines in `src/surfaces/library.ts`.

    import { materials, findMaterial, paint } from 'gharkit/surfaces';
    const walnut = findMaterial('walnut veneer', ['cabinet']);
    paint(walnut.id);                     // ImageBitmap: colour, repeats over walnut.recipe.mm
    paint(walnut.id, { relief: true });   // normal map

`paint` needs a browser with WebGL 2. Serve the folder and open `docs/materials.html` to see them all. A recipe looks like its kind of material; it is no maker's product.

## A whole house

![A cottage from test/house.json](docs/house.png)

## Which format opens where

| Wanted in | Use |
|---|---|
| Revit, ArchiCAD, Tekla | `ifc`: walls with real openings, the door or window in each, rooms, types, quantities, materials |
| FreeCAD, Fusion, SolidWorks, Rhino | `step` |
| AutoCAD, BricsCAD | `dxf` (3D), `dxf2d` (top, front and side), or `step` |
| SketchUp, Blender, web pages, Android, games | `glb` |
| iPhone and iPad, seen in the room | `usdz` |
| 3ds Max, Maya | `obj` |
| 3D printing | `3mf`, `stl` |
| Print, Figma, Illustrator | `svg` |
| Excel | `csv`: every part counted, with size, mass and source |

RVT, SKP and DWG are closed formats. They are not written; the programs that own them open the files above.

## Where the sizes come from

Every part names its source and carries it into the file.

- **standard**: read from the table of the named Indian Standard. Bolts and nuts (IS 1364), washers (IS 2016), bars (IS 1786), clay bricks (IS 1077), aerated blocks (IS 2185 Part 3), beams and channels (IS 808), uPVC pipe (IS 4985).
- **typical**: a common trade size. Confirm with the maker.
- **example**: concrete members. The structural engineer sets the size and the steel.

The standards were read in the editions named, some of which have newer editions. Check the current one before an order or a tender.

## How it is checked

    npm test                                 # closed solids, masses against the tables, sizes, every format, a whole house
    PYTHON=path/to/python tools/check.sh     # every format opened by a reader that is not ours, and its volume compared

The second uses IfcOpenShell (the strict schema rules, and where every item stands), OpenCascade, trimesh, ezdxf and Apple's usdchecker.

## Limits

- Threads, bar ribs and the small radii of rolled sections are not modelled. Section masses are within 3.5% of the standard's.
- Masses come from volume and usual densities; for appliances, sanitaryware and beds they are a usual figure for the whole thing.
- Your own sizes: from half the smallest listed to twice the largest; stock such as bars and pipes can be cut to any length to 12 m. Anything else is refused.
- Beams and channels follow the 1989 edition of IS 808. Other editions differ, for example for MB 100.
- Curves are true in IFC. In the other formats they are 12 to 32 flat sides.
- The files were opened with the libraries above, not in Revit, ArchiCAD, AutoCAD or SketchUp themselves.
- No maker's products: generic shapes only.
- In a whole house, walls that cross in the middle overlap; the roof has no parapet; a stair's rail is not drawn. Which side a door is hung on is not on the plan: every door is written as hung on its left. Walls have one material, not layers. Whether a wall bears load is left out.
- Structure is drawn, never designed. Nothing here says that a beam or a column is strong enough.

## Add a part or a material

See [CONTRIBUTING.md](CONTRIBUTING.md). Parts are welcome that somebody has measured or that a public standard describes.

Made by [LaunchWings](https://launchwings.com), where the same parts and materials stand in homes that you can walk through.
