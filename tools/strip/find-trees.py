"""Finds the single trees in the laser scan of 2016: makes a map of heights above the ground from the points of vegetation, takes its peaks and gives each the crown around it.
Usage: python find-trees.py LASDIR WORKDIR, with numpy, scipy, laspy and pyproj. Writes WORKDIR/crowns.csv: x, z in metres of tools/places.mjs, height, width of the crown,
brightness of its echoes, how full the crown is (mean height over the greatest), share of its cells with an echo. Then comes tree-kinds.py, and write-trees.mjs makes data/strip-trees.bin.
Scan: Latvian Geospatial Information Agency, open data; LAS files of 1 km, EPSG:3059, heights LAS-2000.5."""
import glob
import json
import math
import os
import sys

import laspy
import numpy as np
import pyproj
from scipy import ndimage as nd

LAS, WORK = sys.argv[1:3]
CELL = 0.5
BRIGHT = 29  # mean brightness of the echoes, above it broadleaved
BLOCK = 500  # metres worked on at a time
PAD = 16  # and more on each side, so that a crown on the edge is whole
BOXES = json.load(open(os.path.join(WORK, "boxes.json")))  # written by write-trees.mjs --boxes
KX, KZ = 111320 * math.cos(math.radians(56.9515)), 111132
TO_MAP = pyproj.Transformer.from_crs(3059, 4326, always_xy=True)


def rasters(path):
    """One file of the scan as sheets of half-metre cells, kept in WORK."""
    out = os.path.join(WORK, os.path.basename(path)[:-4] + ".npz")
    if os.path.exists(out):
        return out
    las = laspy.read(path)
    x0, y0 = (round(v / 500) * 500 for v in las.header.mins[:2])
    w, h = (int(round((v - o) / CELL)) for v, o in zip(las.header.maxs[:2], (x0, y0)))
    ix = np.clip(((np.asarray(las.x) - x0) / CELL).astype("i4"), 0, w - 1)
    iy = np.clip(((np.asarray(las.y) - y0) / CELL).astype("i4"), 0, h - 1)
    k, n = iy * w + ix, w * h
    z = np.asarray(las.z).astype("f4")
    kind = np.asarray(las.classification)
    bright = np.asarray(las.intensity).astype("f4")
    ground, green, wood, house = kind == 2, (kind >= 3) & (kind <= 5), (kind >= 4) & (kind <= 5), kind == 6
    low, top = np.full(n, np.inf, "f4"), np.full(n, -np.inf, "f4")
    np.minimum.at(low, k[ground], z[ground])
    np.maximum.at(top, k[green], z[green])
    count = lambda m, v=None: np.bincount(k[m], None if v is None else v[m], minlength=n).reshape(h, w).astype("f4")
    np.savez(out, at=(x0, y0), ground=low.reshape(h, w), top=top.reshape(h, w), house=count(house) > 0, n=count(wood), light=count(wood, bright))
    return out


SHEETS = {}
for f in sorted(glob.glob(os.path.join(LAS, "*.las"))):
    p = rasters(f)
    SHEETS[tuple(int(v) for v in np.load(p)["at"])] = p


def window(x0, y0, x1, y1):
    empty = {"ground": np.inf, "top": -np.inf, "house": 0, "n": 0, "light": 0}
    out = {k: np.full((int((y1 - y0) / CELL), int((x1 - x0) / CELL)), v, "f4") for k, v in empty.items()}
    for (a, b), path in SHEETS.items():
        u0, u1, v0, v1 = max(a, x0), min(a + 1000, x1), max(b, y0), min(b + 1000, y1)
        if u0 >= u1 or v0 >= v1:
            continue
        d = np.load(path)
        at = lambda ox, oy: (slice(int((v0 - oy) / CELL), int((v1 - oy) / CELL)), slice(int((u0 - ox) / CELL), int((u1 - ox) / CELL)))
        for k in out:
            out[k][at(x0, y0)] = d[k][at(a, b)]
    return out


def crowns(x0, y0):
    r = window(x0 - PAD, y0 - PAD, x0 + BLOCK + PAD, y0 + BLOCK + PAD)
    if not np.isfinite(r["ground"]).any():
        return []
    i = nd.distance_transform_edt(~np.isfinite(r["ground"]), return_distances=False, return_indices=True)
    ground = nd.gaussian_filter(r["ground"][i[0], i[1]], 1.5)
    raw = r["top"] - ground
    raw[~np.isfinite(raw)] = 0
    raw = np.clip(raw, 0, 42)
    hit = raw > 1.1
    # gaps of a cell between echoes are closed; wires and masts, which are one cell wide, go away
    solid = nd.binary_closing(hit, np.ones((3, 3)))
    solid = nd.binary_opening(solid, np.ones((3, 3))) & (nd.binary_dilation(r["house"] > 0, iterations=1) == 0)
    full = np.where(solid, np.where(hit, raw, nd.maximum_filter(raw, 3)), 0)
    full = nd.median_filter(full, 3) * solid
    soft = nd.gaussian_filter(full, 1.0) + 1e-5 * np.arange(full.size, dtype="f4").reshape(full.shape) / full.size
    # crowns of broadleaved trees are wider, and their echoes brighter
    near = lambda a: nd.uniform_filter(a, 9)
    wide = near(r["light"]) / np.maximum(near(r["n"]), 1e-3) > BRIGHT
    # every cell looks for the highest one around it, and goes on from there until nothing is higher: the taller the tree, the further it looks
    rad = np.interp(full, [2, 5, 10, 15, 21, 30], [1.0, 1.3, 1.7, 2.0, 2.3, 2.7]) * np.where(wide, 1.6, 1.0) / CELL
    best, to = np.where(solid, soft, -1), np.arange(full.size).reshape(full.shape)
    own = to.copy()
    q = int(rad.max()) + 1
    base = np.pad(np.where(solid, soft, -1), q)
    for dy in range(-q, q + 1):
        for dx in range(-q, q + 1):
            there = base[q + dy : q + dy + full.shape[0], q + dx : q + dx + full.shape[1]]
            up = (dx * dx + dy * dy <= rad * rad) & (there > best) & solid
            best[up] = there[up]
            to[up] = own[up] + dy * full.shape[1] + dx
    to = to.ravel()
    while True:
        on = to[to]
        if (on == to).all():
            break
        to = on
    tops, lab = np.unique(np.where(solid.ravel(), to, -1), return_inverse=True)
    lab = lab.reshape(full.shape) + (0 if tops[0] == -1 else 1)
    tops = tops[tops >= 0]
    n = len(tops)
    if not n:
        return []
    index = np.arange(1, n + 1)
    top = nd.maximum(full, lab, index)
    # what lies far below the top is a bush beside the tree, not its crown
    lab[full < np.concatenate([[0], top])[lab] * 0.35] = 0
    area = nd.sum(np.ones(lab.shape), lab, index) * CELL * CELL
    mean = nd.mean(full, lab, index)
    count = nd.sum(r["n"], lab, index)
    light = nd.sum(r["light"], lab, index) / np.maximum(count, 1)
    seen = nd.mean(hit.astype("f4"), lab, index)
    mid = np.column_stack(np.unravel_index(tops, full.shape))
    centre = np.array(nd.center_of_mass(np.maximum(full, 0.01), np.maximum(lab, 0), index))
    out = []
    for k in range(n):
        if not area[k] > 0:
            continue
        # the trunk stands between the highest point and the middle of the crown
        c = (mid[k] + centre[k]) / 2
        x, y = x0 - PAD + (c[1] + 0.5) * CELL, y0 - PAD + (c[0] + 0.5) * CELL
        if not (x0 <= x < x0 + BLOCK and y0 <= y < y0 + BLOCK):
            continue
        out.append((x, y, top[k], 2 * math.sqrt(area[k] / math.pi), light[k], mean[k] / top[k], seen[k]))
    return out


found = []
back = pyproj.Transformer.from_crs(4326, 3059, always_xy=True)
blocks = set()
for x, z, w, h in BOXES:
    lon, lat = np.array([x, x + w, x, x + w]) / KX + 24.1133, 56.9515 - np.array([z, z, z + h, z + h]) / KZ
    e, n = back.transform(lon, lat)
    for a in range(int(min(e) // BLOCK), int(max(e) // BLOCK) + 1):
        for b in range(int(min(n) // BLOCK), int(max(n) // BLOCK) + 1):
            blocks.add((a * BLOCK, b * BLOCK))
for x0, y0 in sorted(blocks):
    found += crowns(x0, y0)
    print(x0, y0, len(found), flush=True)
t = np.array(found)
lon, lat = TO_MAP.transform(t[:, 0], t[:, 1])
X, Z = (lon - 24.1133) * KX, -(lat - 56.9515) * KZ
keep = np.zeros(len(t), bool)
for x, z, w, h in BOXES:
    keep |= (X >= x) & (X < x + w) & (Z >= z) & (Z < z + h)
np.savetxt(os.path.join(WORK, "crowns.csv"), np.column_stack([X, Z, t[:, 2:]])[keep], "%.2f", ",")
print(int(keep.sum()), "crowns")
