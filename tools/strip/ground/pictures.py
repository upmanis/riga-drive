# Step 1: the orthophoto, in infrared and in colour, resampled to half a metre of the map. It is only read here to work out classes; no picture is kept.
import glob

import numpy as np
from PIL import Image

from common import STRIP, R, to_grid, window

ROWS = 128  # worked on at a time, to need little memory

out = [np.zeros((window(b)[3], window(b)[2], 6), 'f4') for b in STRIP]
for f in sorted(glob.glob('cir/*.tif') + glob.glob('rgb/*.tif')):
    t = [float(v) for v in open(f[:-3] + 'tfw')]
    im, k = None, 0 if f.startswith('cir') else 3
    for a, b in zip(out, STRIP):
        x0, z0, w, h = window(b)
        e, n = to_grid(np.array([x0, x0, x0 + w / R, x0 + w / R]), np.array([z0, z0 + h / R, z0, z0 + h / R]))
        if e.max() < t[4] or e.min() > t[4] + 2500 or n.min() > t[5] or n.max() < t[5] - 2500:
            continue
        if im is None:
            im = np.asarray(Image.open(f))
        for top in range(0, h, ROWS):
            m = min(ROWS, h - top)
            zz, xx = np.mgrid[top * 2:(top + m) * 2, 0:w * 2]
            E, N = to_grid(x0 + (xx + .5) / R / 2, z0 + (zz + .5) / R / 2)
            u = np.floor((E - t[4]) / t[0] + .5).astype('i4')
            v = np.floor((N - t[5]) / t[3] + .5).astype('i4')
            ok = (u >= 0) & (v >= 0) & (u < im.shape[1]) & (v < im.shape[0])
            px = np.zeros((*u.shape, 3), 'f4')
            px[ok] = im[v[ok], u[ok], :3]
            a[top:top + m, :, k:k + 3] += px.reshape(m, 2, w, 2, 3).mean((1, 3))
    print(f, im is not None, flush=True)
for i, a in enumerate(out):
    np.save(f'pic{i + 1}.npy', np.clip(a, 0, 255).astype('u1'))
    print(i + 1, a.shape, 'empty', float((a.sum(-1) == 0).mean()))
