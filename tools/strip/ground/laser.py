# Step 2: the laser scan of 2016, half a metre at a time: how strongly bare ground throws the beam back, how high things stand above it, and where trees cover it.
import glob
import os

import laspy
import numpy as np

from common import STRIP, R, from_grid, window

rows = []
for b in STRIP:
    x0, z0, w, h = window(b)
    rows.append((x0, z0, w, h, {k: np.zeros(w * h, 'f4') for k in ['n', 'sum', 'tree', 'roof', 'low']}))
for f in sorted(glob.glob(os.environ['LIDAR'] + '/*.las')):
    with laspy.open(f) as g:
        H = g.header
        cx, cz = from_grid(np.array([H.mins[0], H.maxs[0], H.mins[0], H.maxs[0]]), np.array([H.mins[1], H.mins[1], H.maxs[1], H.maxs[1]]))
        near = [r for r in rows if cx.max() > r[0] and cx.min() < r[0] + r[2] / R and cz.max() > r[1] and cz.min() < r[1] + r[3] / R]
        if not near:
            continue
        for p in g.chunk_iterator(4_000_000):
            x, z = from_grid(np.asarray(p.x), np.asarray(p.y))
            kind = np.asarray(p.classification)
            single = np.asarray(p.number_of_returns) == 1
            strong = np.asarray(p.intensity).astype('f4')
            for x0, z0, w, h, S in near:
                u = np.floor((x - x0) * R).astype('i4')
                v = np.floor((z - z0) * R).astype('i4')
                k = (u >= 0) & (v >= 0) & (u < w) & (v < h)
                q = v[k] * w + u[k]
                c, s, i = kind[k], single[k], strong[k]
                add = lambda name, m, weights=None: S.__setitem__(name, S[name] + np.bincount(q[m], weights, minlength=w * h).astype('f4'))
                plain = (c == 2) & s
                add('n', plain)
                add('sum', plain, i[plain])
                add('tree', (c == 4) | (c == 5))
                add('low', c == 3)
                add('roof', c == 6)
    print(f, flush=True)
for i, (x0, z0, w, h, S) in enumerate(rows):
    np.savez(f'las{i + 1}.npz', **{k: v.reshape(h, w) for k, v in S.items()})
    n = S['n'] > 0
    print(i + 1, 'cells with bare ground', float(n.mean()), 'strength', np.percentile(S['sum'][n] / S['n'][n], [5, 25, 50, 75, 95]))
