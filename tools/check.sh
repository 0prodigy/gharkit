#!/bin/sh
# Every format against a reader that is not ours, side by side; about half a minute.   PYTHON=path/to/python tools/check.sh
cd "$(dirname "$0")/.." || exit 1
node tools/check.mjs out/check test/house.json || exit 1
printf '%s\n' "ifc 0 4" "ifc 1 4" "ifc 2 4" "ifc 3 4" "step 0 2" "step 1 2" "usdz 0 2" "usdz 1 2" glb stl 3mf obj dxf dxf2d |
  xargs -P 6 -I{} sh -c "${PYTHON:-python3} tools/check.py out/check {}"
