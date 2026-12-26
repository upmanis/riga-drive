"""Measures the buildings of the strip to the airport: height of the roof edge and of the ridge, kind of roof, and parts of different height.

Two sources. The city's 3D model: Riga City Council, "Rīgas apkaimju LOD2 modeļi", scan of 2022, CC BY 4.0,
https://data.gov.lv/dati/eng/dataset/rigas-apkaimju-lod2-modeli.
The laser scan of Latvia by LĢIA, flown here in 2016, CC BY 4.0: points of class 6 (buildings) and, where these are missing, all points above the ground.
Both become points with a height inside an outline of the map, so that one and the same fit measures them. The model comes first where it
covers 85 % of an outline.

Usage: node tools/strip/outlines.mjs > outlines.json
       python tools/strip/measure-buildings.py outlines.json FOLDER_LOD2 FOLDER_LAS measured.json roofs.json   (needs numpy, shapely 2, laspy, pyproj)
FOLDER_LOD2 holds the CityGML files of the neighbourhoods, as they are or packed with gzip (*.gml, *.gz); FOLDER_LAS the tiles of the scan (*.las).
"""

import gzip, json, math, re, sys
from pathlib import Path

import laspy
import numpy as np
import pyproj
import shapely
from shapely import STRtree
from shapely.geometry import Polygon

LAT, LON = 56.9515, 24.1133
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
TO_DEG = pyproj.Transformer.from_crs(3059, 4326, always_xy=True)


def to_map(e, n):
    lon, lat = TO_DEG.transform(e, n)
    return (np.asarray(lon) - LON) * KX, -(np.asarray(lat) - LAT) * KZ


# ---------- the city's model: every building one closed body of flat faces ----------
def bodies(folder, box):
    """[(faces, outline box)]: faces that look up, as arrays of corners [x, height, z], and the others."""
    out = []
    for f in sorted(folder.iterdir()):
        if f.suffix not in ('.gml', '.gz'):
            continue
        rings, names, body = [], [], -1
        with (gzip.open if f.suffix == '.gz' else open)(f, 'rt', encoding='utf-8') as lines:
            for line in lines:
                line = line.strip()
                if line.startswith('<gen:GenericCityObject'):
                    body += 1
                elif line.startswith('<gml:posList'):
                    v = np.array(line[line.index('>') + 1 : line.index('</')].split(), float).reshape(-1, 3)
                    rings.append(v[:-1])
                    names.append(body)
                elif line.startswith('<gml:interior'):
                    raise ValueError(f'{f}: a face with a hole: not foreseen')
        if not rings:
            continue
        n = np.array([len(r) for r in rings])
        v = np.concatenate(rings)
        x, z = to_map(v[:, 1], v[:, 0])
        v = np.stack([x, v[:, 2], z], 1)
        at = np.concatenate([[0], np.cumsum(n)])
        names = np.array(names)
        lo, hi = np.searchsorted(names, np.arange(body + 1)), np.searchsorted(names, np.arange(body + 1), 'right')
        for a, b in zip(lo, hi):
            if a == b:
                continue
            p = v[at[a] : at[b]]
            x0, z0, x1, z1 = p[:, 0].min(), p[:, 2].min(), p[:, 0].max(), p[:, 2].max()
            if x1 < box[0] or x0 > box[2] or z1 < box[1] or z0 > box[3]:
                continue
            out.append(([v[at[k] : at[k + 1]] for k in range(a, b)], (x0, z0, x1, z1)))
        print(f.name, 'bodies near the strip so far:', len(out), file=sys.stderr)
    return out


def plane(p):
    """Newell's normal of a face [x, height, z], and its size."""
    q = np.roll(p, -1, 0)
    n = np.array(
        [
            ((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2])).sum(),
            ((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0])).sum(),
            ((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1])).sum(),
        ]
    )
    size = np.linalg.norm(n)
    return (n / size if size > 1e-9 else n), size / 2


def tops(body, xz):
    """Height of the top of a body over points, nan beside it."""
    h = np.full(len(xz), -np.inf)
    for p in body['up']:
        n, c = p['n'], p['c']
        inside = shapely.contains_xy(p['poly'], xz[:, 0], xz[:, 1])
        y = c[1] - (n[0] * (xz[inside, 0] - c[0]) + n[2] * (xz[inside, 1] - c[2])) / n[1]
        h[inside] = np.maximum(h[inside], y)
    h[np.isinf(h)] = np.nan
    return h


def prepared(faces):
    # which way round the faces turn differs between files: the volume of the closed body tells
    planes = [plane(p) for p in faces]
    mid = np.concatenate(faces).mean(0)
    turn = 1 if sum((p.mean(0) - mid) @ n * size for p, (n, size) in zip(faces, planes)) > 0 else -1
    up = []
    for p, (n, size) in zip(faces, planes):
        n = n * turn
        if n[1] < 0.05 or size < 0.05:
            continue
        poly = Polygon(p[:, [0, 2]])
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.area > 0.01:
            up.append({'n': n, 'c': p.mean(0), 'poly': poly})
    return {'up': up, 'faces': faces, 'turn': turn, 'area': sum(u['poly'].area for u in up)}


# ---------- the scan ----------
def scan(folder, polys, box):
    """All points of the scan above and on the ground inside the outlines: x, z, height, class."""
    w, h = int(box[2] - box[0]) + 2, int(box[3] - box[1]) + 2
    mask = np.zeros((h, w), bool)
    for p in polys:
        x0, z0, x1, z1 = p.bounds
        mask[int(z0 - box[1]) : int(z1 - box[1]) + 2, int(x0 - box[0]) : int(x1 - box[0]) + 2] = True
    out = []
    for f in sorted(folder.glob('*.las')):
        with laspy.open(f) as r:
            for c in r.chunk_iterator(2_000_000):
                x, z = to_map(np.asarray(c.x), np.asarray(c.y))
                i, j = (x - box[0]).astype(int), (z - box[1]).astype(int)
                ok = (i >= 0) & (j >= 0) & (i < w) & (j < h)
                ok[ok] = mask[j[ok], i[ok]]
                k = np.asarray(c.classification)
                ok &= (k != 7) & (k != 9)
                out.append(np.stack([x[ok], z[ok], np.asarray(c.z)[ok], k[ok]], 1).astype(np.float32))
        print(f.name, sum(map(len, out)), 'points', file=sys.stderr)
    p = np.concatenate(out)
    cell = (p[:, 1] - box[1]).astype(int) // 8 * 4096 + (p[:, 0] - box[0]).astype(int) // 8
    order = np.argsort(cell, kind='stable')
    return p[order], cell[order]


def inside_of(poly, pts, cell, box):
    x0, z0, x1, z1 = poly.bounds
    rows = range(int(z0 - box[1]) // 8, int(z1 - box[1]) // 8 + 1)
    a, b = int(x0 - box[0]) // 8, int(x1 - box[0]) // 8
    got = [pts[np.searchsorted(cell, r * 4096 + a) : np.searchsorted(cell, r * 4096 + b, 'right')] for r in rows]
    p = np.concatenate(got)
    return p[shapely.contains_xy(poly, p[:, 0], p[:, 1])]


# ---------- one roof ----------
def frame(poly):
    """The middle and the two directions of a building: the long one first."""
    q = np.array(poly.minimum_rotated_rectangle.exterior.coords)[:4]
    e = q[1] - q[0], q[2] - q[1]
    a, b = e if np.linalg.norm(e[0]) >= np.linalg.norm(e[1]) else (e[1], e[0])
    u = a / np.linalg.norm(a)
    return q.mean(0), u, np.array([-u[1], u[0]])


def line(t, y):
    """y = a + b t without the worst eighth of the points: (a, b, typical miss)."""
    keep = np.ones(len(t), bool)
    for _ in range(4):
        A = np.stack([np.ones(keep.sum()), t[keep]], 1)
        c = np.linalg.lstsq(A, y[keep], rcond=None)[0]
        d = np.abs(y - c[0] - c[1] * t)
        keep = d <= np.quantile(d, 0.88) + 1e-6
    return c[0], c[1], float(np.sqrt((np.minimum(d, 3) ** 2).mean()))


def fit(poly, p):
    """The simple roof that suits the points best: kind, edge and rise as the building kit draws them, and the typical miss in metres."""
    y = p[:, 2]
    c, u, v = frame(poly)
    q = np.stack([(p[:, :2] - c) @ u, (p[:, :2] - c) @ v], 1)
    ring = np.array(poly.exterior.coords)[:-1]
    s = np.stack([(ring - c) @ u, (ring - c) @ v], 1)
    half = (s.max(0) - s.min(0)) / 2
    mid = (s.max(0) + s.min(0)) / 2
    best = []
    m = float(np.median(y))
    best.append((float(np.sqrt((np.minimum(np.abs(y - m), 3) ** 2).mean())), 'flat', m, 0.0, None))
    square = len(ring) == 4 or poly.area > 0.93 * poly.minimum_rotated_rectangle.area
    if len(p) >= 8 and half[1] > 1:
        A = np.concatenate([np.ones((len(q), 1)), q], 1)
        k = np.linalg.lstsq(A, y, rcond=None)[0]
        d = np.abs(y - A @ k)
        keep = d <= np.quantile(d, 0.88) + 1e-6
        if keep.sum() >= 6:
            k = np.linalg.lstsq(A[keep], y[keep], rcond=None)[0]
            d = np.abs(y - A @ k)
        g = math.hypot(k[1], k[2])
        run = k[1] * s[:, 0] + k[2] * s[:, 1]
        if g > 0.03 and square:
            down = -(k[1] * u + k[2] * v)
            best.append(
                (
                    float(np.sqrt((np.minimum(d, 3) ** 2).mean())),
                    'skillion',
                    float(k[0] + run.min()),
                    float(run.max() - run.min()),
                    round(math.degrees(math.atan2(down[1], down[0])) % 360),
                )
            )
        for ax in (1, 0):
            a, b, miss = line(half[ax] - np.abs(q[:, ax] - mid[ax]), y)
            if b > 0.05 and square:
                best.append((miss + (0.08 if ax == 0 else 0), 'gabled' if ax == 1 else 'gabled-across', float(a), float(b * half[ax]), None))
        d = shapely.distance(poly.exterior, shapely.points(p[:, :2]))
        a, b, miss = line(np.minimum(d, 12), y)
        if b > 0.05:
            best.append((miss + 0.04, 'hipped', float(a), float(b * min(12, max(d.max(), 0.5))), None))
    flat = best[0]
    pick = min(best, key=lambda o: o[0])
    if pick[1] != 'flat' and (pick[3] < 0.6 or flat[0] - pick[0] < 0.12 or flat[0] < 0.25):
        pick = flat
    return pick


def cost(f, n):
    return f[0] ** 2 * n


def split(poly, p, depth, full):
    """Cuts a building along its own directions where the height jumps, as long as that explains the points much better. [(outline, points, fit)]"""
    whole = fit(poly, p)
    if depth == 0 or whole[0] < 0.75 or poly.area < 60 or len(p) < 40:
        return [(poly, p, whole)]
    c, u, v = frame(full)
    ring = np.array(poly.exterior.coords)[:-1] - c
    tries = []
    for ax in (u, v):
        t = (p[:, :2] - c) @ ax
        o = np.argsort(t)
        t, y = t[o], p[o, 2]
        n = len(y)
        s, s2 = np.cumsum(y), np.cumsum(y * y)
        k = np.arange(1, n)
        left = s2[k - 1] - s[k - 1] ** 2 / k
        right = s2[-1] - s2[k - 1] - (s[-1] - s[k - 1]) ** 2 / (n - k)
        lo, hi = t[0] + 3, t[-1] - 3
        ok = (t[1:] > lo) & (t[1:] < hi)
        if not ok.any():
            continue
        both = np.where(ok, left + right, np.inf)
        for _ in range(3):
            i = int(np.argmin(both))
            if not np.isfinite(both[i]):
                break
            tries.append((ax, float((t[i] + t[i + 1]) / 2)))
            both[np.abs(t[1:] - t[i]) < 4] = np.inf
    best = None
    x0, z0, x1, z1 = full.bounds
    far = math.hypot(x1 - x0, z1 - z0) + 10
    for ax, t in tries:
        at = np.sort(ring @ ax)
        near = at[np.argmin(np.abs(at - t))]
        if abs(near - t) < 1.3:
            t = float(near)
        across = np.array([-ax[1], ax[0]])
        a, b = c + ax * t + across * far, c + ax * t - across * far
        sides = [Polygon([a, b, b + ax * k * far, a + ax * k * far]) for k in (-1, 1)]
        parts = []
        for side in sides:
            g = poly.intersection(side)
            parts += [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 0.5]
        if len(parts) < 2 or len(parts) > 3 or any(q.area < max(14, full.area * 0.05) or q.area / q.length < 0.7 for q in parts):
            continue
        got = []
        for q in parts:
            q = shapely.simplify(q, 0.05)
            m = p[shapely.contains_xy(q, p[:, 0], p[:, 1])]
            if len(m) < 8:
                break
            got.append((q, m, fit(q, m)))
        if len(got) < len(parts):
            continue
        all_ = sum(cost(f, len(m)) for _, m, f in got)
        level = [f[2] + f[3] / 2 for _, _, f in got]
        if max(level) - min(level) < 1.6:
            continue
        if best is None or all_ < best[0]:
            best = (all_, got)
    if best is None or best[0] > 0.5 * cost(whole, len(p)):
        return [(poly, p, whole)]
    out = []
    for q, m, _ in best[1]:
        out += split(q, m, depth - 1, full)
    return out


# ---------- a roof in its measured shape, as tools/fetch-roofs.mjs makes them ----------
def triangles(body):
    out = []
    for p in body['faces']:
        n, size = plane(p)
        if size < 0.02:
            continue
        n = n * body['turn']
        k = int(np.argmax(np.abs(n)))
        flat = np.delete(p, k, 1)
        poly = Polygon(flat)
        if not poly.is_valid:
            continue
        for t in shapely.constrained_delaunay_triangles(poly).geoms if hasattr(shapely, 'constrained_delaunay_triangles') else ears(flat):
            c = np.array(t.exterior.coords)[:3] if hasattr(t, 'exterior') else t
            q = np.array([p[np.argmin(np.hypot(*(flat - w).T))] for w in c])
            m = np.cross(q[1] - q[0], q[2] - q[0])
            out.append(q[[0, 2, 1]] if m @ n < 0 else q)
    return out


def above(t, y):
    o = []
    for i in range(3):
        p, q = t[i], t[(i + 1) % 3]
        if p[1] >= y:
            o.append(p)
        if (p[1] >= y) != (q[1] >= y):
            o.append(p + (q - p) * ((y - p[1]) / (q[1] - p[1])))
    return o


def shape(body, edge):
    at, v, t = {}, [], []
    for tri in triangles(body):
        n = np.cross(tri[1] - tri[0], tri[2] - tri[0])
        if n[1] < -0.2 * np.linalg.norm(n):
            continue  # seen only from inside
        o = []
        for p in above(tri, edge):
            c = tuple(float(round(w * 20) / 20) for w in (p[0], p[1] - edge, p[2]))  # 5 cm
            if c not in at:
                at[c] = len(v)
                v.append(c)
            o.append(at[c])
        for i in range(1, len(o) - 1):
            if len({o[0], o[i], o[i + 1]}) == 3 and max(v[k][1] for k in (o[0], o[i], o[i + 1])) > 0:
                t.append([o[0], o[i], o[i + 1]])
    return {'v': [[int(w) if w == int(w) else w for w in c] for c in v], 't': t}


def main():
    outlines, lod2, las, to, roofs = sys.argv[1:]
    todo = json.loads(Path(outlines).read_text())
    polys = []
    for b in todo:
        p = Polygon(b['rings'][0], [h for h in b['rings'][1:] if len(h) > 2])
        polys.append(p if p.is_valid else max(getattr(p.buffer(0), 'geoms', [p.buffer(0)]), key=lambda g: g.area))
    all_ = shapely.total_bounds(np.array(polys))
    box = (all_[0] - 20, all_[1] - 20, all_[2] + 20, all_[3] + 20)
    models = bodies(Path(lod2), box)
    tree = STRtree([shapely.box(*b) for _, b in models])
    ready = {}
    pts, cell = scan(Path(las), polys, box)
    out, shapes = {}, {}
    for b, poly in zip(todo, polys):
        base = b['base']
        rec = {}
        # the model: points on a grid, half a metre from the walls
        inner = poly.buffer(-0.5) if poly.area > 25 else poly.buffer(-0.2)
        if inner.is_empty:
            inner = poly
        step = 0.5 if poly.area < 1500 else 1 if poly.area < 8000 else 2
        x0, z0, x1, z1 = inner.bounds
        g = np.stack(np.meshgrid(np.arange(x0 + step / 3, x1, step), np.arange(z0 + step / 3, z1, step)), -1).reshape(-1, 2)
        g = g[shapely.contains_xy(inner, g[:, 0], g[:, 1])]
        near = []
        for k in tree.query(poly):
            if k not in ready:
                ready[k] = prepared(models[k][0])
            h = tops(ready[k], g) if len(g) else np.array([])
            if len(h) and np.isfinite(h).mean() > 0.02:
                near.append((float(np.isfinite(h).mean()), k, h))
        near.sort(key=lambda o: -o[0])
        sets = {}
        if near:
            h = np.nanmax(np.stack([o[2] for o in near] + [np.full(len(g), np.nan)]), 0) if len(near) > 1 else near[0][2]
            ok = np.isfinite(h)
            rec['model_cover'] = round(float(ok.mean()), 2)
            sets['model'] = np.concatenate([g[ok], h[ok, None]], 1)
        # the scan
        s = inside_of(inner, pts, cell, box).astype(float)
        house = s[(s[:, 3] == 6) & (s[:, 2] > base + 1.6)]
        high = s[(s[:, 3] != 2) & (s[:, 2] > base + 1.9)]
        cells = max(1, inner.area)
        cover = lambda q: len(np.unique(np.floor(q[:, 0]) * 1e5 + np.floor(q[:, 1]))) / cells
        rec['scan_cover'] = round(min(1, cover(house)), 2) if len(house) else 0
        rec['scan_ground'] = round(float((s[:, 3] == 2).mean()), 2) if len(s) else None
        sets['scan'] = house[:, :3].astype(float)
        if rec['scan_cover'] < 0.4 and len(high):
            rec['high_cover'] = round(min(1, cover(high)), 2)
            sets['high'] = high[:, :3].astype(float)
        for name, p in sets.items():
            if len(p) < 6:
                continue
            f = split(poly, p, 3 if poly.area < 3000 else 4, poly)
            whole = fit(poly, p)
            tell = lambda o: {
                'kind': o[1],
                'eave': round(o[2] - base, 2),
                'roof': round(o[3], 2),
                'miss': round(o[0], 2),
                **({'slope': o[4]} if o[4] is not None else {}),
            }
            r = {**tell(whole), 'top': round(float(np.quantile(p[:, 2], 0.98)) - base, 2), 'n': len(p)}
            if len(f) > 1:
                r['parts'] = [
                    {
                        **tell(o),
                        'area': round(q.area),
                        'outline': [[round(x, 2), round(z, 2)] for x, z in q.exterior.coords[:-1]],
                        'holes': [[[round(x, 2), round(z, 2)] for x, z in h.coords[:-1]] for h in q.interiors],
                    }
                    for q, _, o in f
                ]
            rec[name] = r
        # its measured shape, where one body of the model is this house and no simple roof is close
        m = rec.get('model')
        if near and m and near[0][0] >= 0.85 and 'parts' not in m and (m['kind'] != 'flat' or 0.55 < m['miss'] and poly.area < 450) and poly.area > 40:
            body = ready[near[0][1]]
            ring = poly.exterior
            t = np.arange(0.25, ring.length, 0.5)
            rim = shapely.get_coordinates(shapely.line_interpolate_point(ring, t))
            rim = np.concatenate([rim + d for d in ([0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35])])
            rim = rim[shapely.contains_xy(poly, rim[:, 0], rim[:, 1])]
            h = tops(body, rim)
            h = np.sort(h[np.isfinite(h)])
            if len(h) > 10:
                edge = h[len(h) // 4]
                low = float((near[0][2] < edge - 1.5).mean())
                rec['edge'] = round(edge - base, 2)
                church = b['tags']['building'] in ('church', 'chapel')  # its tower and its low side rooms belong to the shape
                if church or h[len(h) // 2] <= edge + 3 and low <= 0.2 and body['area'] <= poly.area * 1.25:
                    q = shape(body, edge)
                    if q['t']:
                        shapes[b['id']] = q
                        rec['shape'] = len(q['t'])
        out[b['id']] = rec
    Path(to).write_text(json.dumps(out))
    Path(roofs).write_text(json.dumps(shapes))
    print(len(out), 'buildings,', len(shapes), 'roofs in their shape', file=sys.stderr)


main()
