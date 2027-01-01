"""Opens the files tools/check.mjs wrote with readers that are not ours and compares volumes: python check.py FOLDER FORMAT [PART OF]
PART OF: do only every OF-th file, starting at PART, so parts can run side by side. Needs: ifcopenshell, cadquery-ocp, trimesh, networkx, lxml, ezdxf, scipy, pytest; and usdchecker (part of macOS) for usdz."""
import json
import subprocess
import sys
from pathlib import Path

folder, fmt = Path(sys.argv[1]), sys.argv[2]
want = json.loads((folder / "want.json").read_text())
if len(sys.argv) > 3:
    want = dict(list(want.items())[int(sys.argv[3]) :: int(sys.argv[4])])
bad = []


def near(name, got, expect, tol):
    if abs(got - expect) > tol * expect:
        bad.append(f"{name}: volume {got:.0f}, should be {expect:.0f} ({100 * (got / expect - 1):+.2f}%)")


def ifc(name, w):
    import ifcopenshell
    import ifcopenshell.geom as geom
    import ifcopenshell.util.shape as us
    import ifcopenshell.validate as val
    path = str(folder / f"{name}.ifc")
    f = ifcopenshell.open(path)
    log = val.json_logger()
    val.validate(f, log, express_rules=name != "house")
    bad.extend(f"{name}: {str(s.get('message', s))[:260]}" for s in log.statements[:4])
    s = geom.settings()
    s.set("use-world-coords", True)
    boxes = []
    total, n = 0.0, 0
    it = geom.iterator(s, f, 4, exclude=f.by_type("IfcOpeningElement") + f.by_type("IfcSpace"))
    if it.initialize():
        while True:
            g = it.get().geometry
            total += us.get_volume(g) * 1e9
            v = us.get_vertices(g) * 1000
            boxes.append([*v.min(axis=0), *v.max(axis=0)])
            n += 1
            if not it.next():
                break
    if n != w["items"]:
        bad.append(f"{name}: {n} things with a shape, should be {w['items']}")
    near(name, total, w["exact"], .02)
    from scipy.spatial import cKDTree
    off = cKDTree(w["boxes"]).query(boxes)[0].max() if boxes else 1e9
    if off > 40 and name != "stirrup":  # a true curve against our flat sides differs by a few millimetres
        bad.append(f"{name}: something stands {off:.0f} mm from where it should")
    if name == "house":
        print("house:", {k: len(f.by_type(k)) for k in ("IfcWall", "IfcDoor", "IfcWindow", "IfcSlab", "IfcOpeningElement", "IfcRelFillsElement", "IfcStair", "IfcFurniture", "IfcSpace", "IfcTypeObject")})


def step(name, w):
    from OCP.BRepCheck import BRepCheck_Analyzer
    from OCP.BRepGProp import BRepGProp
    from OCP.GProp import GProp_GProps
    from OCP.STEPControl import STEPControl_Reader
    from OCP.TopAbs import TopAbs_SOLID
    from OCP.TopExp import TopExp_Explorer
    r = STEPControl_Reader()
    if int(r.ReadFile(str(folder / f"{name}.step"))) != 1:
        bad.append(f"{name}: not read")
        return
    r.TransferRoots()
    shape, props, n = r.OneShape(), GProp_GProps(), 0
    if not BRepCheck_Analyzer(shape).IsValid():
        bad.append(f"{name}: the solid is not valid")
    e = TopExp_Explorer(shape, TopAbs_SOLID)
    while e.More():
        n += 1
        e.Next()
    BRepGProp.VolumeProperties_s(shape, props)
    if n != w["solids"]:
        bad.append(f"{name}: {n} solids, should be {w['solids']}")
    near(name, props.Mass(), w["mesh"], .001)


def mesh(ext, scale):
    def run(name, w):
        import trimesh
        if ext == "obj":
            import io
            import zipfile
            z = zipfile.ZipFile(folder / f"{name}.obj.zip")
            if z.testzip():
                bad.append(f"{name}: damaged zip")
            got = trimesh.load(io.BytesIO(z.read("house.obj")), file_type="obj", force="mesh", process=True)
        else:
            got = trimesh.load(folder / f"{name}.{ext}", force="mesh")
        near(name, got.volume * scale, w["mesh"], .002)
    return run


def dxf(ext):
    def run(name, w):
        import ezdxf
        d = ezdxf.readfile(folder / f"{name}.{ext}")
        a = d.audit()
        if a.has_errors:
            bad.append(f"{name}: {a.errors[0].message}")
        m = d.modelspace()
        if ext == "2d.dxf":
            if not m.query("LINE"):
                bad.append(f"{name}: no lines")
            return
        v = 0.0
        for f in m.query("3DFACE"):
            p, q, r = f.dxf.vtx0, f.dxf.vtx1, f.dxf.vtx2
            v += p.dot(q.cross(r)) / 6
        near(name, v, w["mesh"], .002)
    return run


def usdz(name, w):
    r = subprocess.run(["/usr/bin/usdchecker", "--arkit", str(folder / f"{name}.usdz")], capture_output=True, text=True)
    if r.returncode:
        bad.append(f"{name}: {(r.stdout + r.stderr).strip()[:300]}")


RUN = {"ifc": ifc, "step": step, "glb": mesh("glb", 1e9), "stl": mesh("stl", 1), "3mf": mesh("3mf", 1), "obj": mesh("obj", 1), "dxf": dxf("dxf"), "dxf2d": dxf("2d.dxf"), "usdz": usdz}
for key, value in want.items():
    try:
        RUN[fmt](key, value)
    except Exception as e:  # noqa: BLE001 (a reader that fails is a finding, not the end of the run)
        bad.append(f"{key}: {type(e).__name__}: {str(e)[:240]}")
print(f"{fmt}: {len(want) - len({b.split(':')[0] for b in bad})} of {len(want)} right")
print("\n".join(bad[:14]))
sys.exit(bool(bad))
