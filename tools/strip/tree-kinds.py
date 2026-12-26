"""Tells conifers from broadleaved trees among the crowns of find-trees.py. Where there is an orthophoto it goes by colour: conifers are grey-blue,
broadleaved trees yellow-green.
From those trees it learns what the two look like to the laser, and judges the others by that.
Usage: python tree-kinds.py WORKDIR ORTHODIR, with numpy, scipy, pillow and pyproj. Reads crowns.csv, writes crowns-kinds.csv: the same with one more
column, 1 for a conifer.
Orthophoto: Latvian Geospatial Information Agency, 6th cycle, 25 cm, open data; the sheets 4222-*.tif with their .tfw, which show the airport."""
import glob
import math
import os
import sys

import numpy as np
import pyproj
from PIL import Image
from scipy.spatial import cKDTree

WORK, ORTHO = sys.argv[1:3]
Image.MAX_IMAGE_PIXELS = None
KX, KZ = 111320 * math.cos(math.radians(56.9515)), 111132
t = np.loadtxt(os.path.join(WORK, "crowns.csv"), delimiter=",")
X, Z, H, W, LIGHT, FULL, SEEN = t.T
east, north = pyproj.Transformer.from_crs(4326, 3059, always_xy=True).transform(24.1133 + X / KX, 56.9515 - Z / KZ)

# share of blue less share of red, in the sunny half of a crown
blue = np.full(len(t), np.nan)
for tif in sorted(glob.glob(os.path.join(ORTHO, "4222-*.tif"))):
    dx, _, _, dy, x0, y0 = (float(l) for l in open(tif[:-3] + "tfw"))
    a = np.asarray(Image.open(tif))
    u, v = ((east - x0) / dx).round().astype(int), ((north - y0) / dy).round().astype(int)
    r = np.clip(W * 0.35 * 4, 2, 14).astype(int)
    for k in np.where((u > 15) & (v > 15) & (u < a.shape[1] - 15) & (v < a.shape[0] - 15))[0]:
        p = a[v[k] - r[k] : v[k] + r[k] + 1, u[k] - r[k] : u[k] + r[k] + 1, :3].reshape(-1, 3).astype(float)
        s = p.sum(1)
        c = p[s >= np.median(s)].mean(0)
        blue[k] = (c[2] - c[0]) / max(1, c.sum())

tall = H > 6
where = np.where(tall)[0]
around = [where[l] for l in cKDTree(t[tall, :2]).query_ball_point(t[:, :2], 15)]
F = np.zeros((len(t), 10))
stand = np.full(len(t), np.nan)
for i, l in enumerate(around):
    if len(l):
        F[i] = [LIGHT[i], FULL[i], SEEN[i], W[i] / H[i], LIGHT[l].mean(), FULL[l].mean(), SEEN[l].mean(), H[l].std(), len(l), LIGHT[l].std()]
        b = blue[l]
        stand[i] = b[np.isfinite(b)].mean() if np.isfinite(b).any() else np.nan
hue = np.where(np.isfinite(stand), 0.5 * blue + 0.5 * stand, blue)

sure = tall & np.isfinite(hue) & ((hue < 0.055) | (hue > 0.09))
y = hue > 0.075
D = np.column_stack([(F - F[sure].mean(0)) / F[sure].std(0), np.ones(len(t))])


def fit(m):
    w = np.zeros(D.shape[1])
    for _ in range(30):
        p = 1 / (1 + np.exp(-D[m] @ w))
        w += np.linalg.solve((D[m] * (p * (1 - p))[:, None]).T @ D[m] + 5 * np.eye(len(w)), D[m].T @ (y[m] - p) - 5 * w)
    return w


# how good it is: learned from four fifths of the squares of 300 m, tried on the last fifth
fold = (np.floor(X / 300) + np.floor(Z / 300) * 7).astype(int) % 5
hits = [((D[sure & (fold == f)] @ fit(sure & (fold != f)) > 0) == y[sure & (fold == f)]).mean() for f in range(5)]
print("trees with a clear colour", int(sure.sum()), "conifers", round(float(y[sure].mean()), 2), "right by the laser alone", np.round(hits, 2))
laser = D @ fit(sure) > 0
low = (LIGHT < 26) & (SEEN < 0.93)  # what is lower than 6 m stands alone, mostly
needle = np.where(np.isfinite(hue) & tall, hue > 0.075, np.where(tall, laser, low)) & (LIGHT < 32)
np.savetxt(os.path.join(WORK, "crowns-kinds.csv"), np.column_stack([t, needle]), "%.2f", ",")
print("conifers", int(needle.sum()), "of", len(t))
