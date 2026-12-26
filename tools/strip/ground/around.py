# What the land beside the strip is, in squares of 32 m, for tools/open-land.mjs: 0 open, 1 town, 2 wood. Needs the Overture themes buildings, land and land_use.
import base64
import json
import math
import os
import sys
import zlib

import numpy as np
import pyarrow.parquet as parquet
import shapely
from PIL import Image, ImageDraw
from scipy.ndimage import uniform_filter

from common import ROOT, STRIP

LAT, LON = 56.9515, 24.1133
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
S, FINE, REACH = 32, 4, 480
x0 = min(b[0] for b in STRIP) - REACH
z0 = min(b[1] for b in STRIP) - REACH
w = math.ceil((max(b[0] + b[2] for b in STRIP) + REACH - x0) / S)
h = math.ceil((max(b[1] + b[3] for b in STRIP) + REACH - z0) / S)


def draw(theme, wanted):
    """The outlines of a theme as a picture with squares of FINE metres."""
    image = Image.new('L', (w * S // FINE, h * S // FINE))
    pen = ImageDraw.Draw(image)
    table = parquet.read_table(os.path.join(sys.argv[1], theme + '.parquet'), columns=['geometry', 'subtype', 'class'])
    for row in table.to_pylist():
        if not wanted(row['subtype'], row['class']):
            continue
        for part in shapely.get_parts(shapely.from_wkb(row['geometry'])):
            if part.geom_type == 'Polygon':
                pen.polygon([((x - LON) * KX / FINE - x0 / FINE, (LAT - y) * KZ / FINE - z0 / FINE) for x, y in part.exterior.coords], fill=1)
    return np.asarray(image, 'f4')


def coarse(fine):
    n = S // FINE
    return fine.reshape(h, n, w, n).mean((1, 3))


built = coarse(uniform_filter(draw('building', lambda s, c: True), 200 // FINE))
wood = coarse(draw('land', lambda s, c: s == 'forest'))
airport = coarse(draw('land_use', lambda s, c: s == 'airport' or c in ('airport', 'aerodrome')))
out = np.zeros((h, w), 'u1')
out[wood > .5] = 2
out[(built > .13) & (wood <= .5) & (airport <= .5)] = 1
print('open, town, wood:', np.bincount(out.ravel()) / out.size)
cells = base64.b64encode(zlib.compress(out.tobytes(), 9)).decode()
json.dump({'x': x0, 'z': z0, 'size': S, 'w': w, 'h': h, 'cells': cells}, open(os.path.join(ROOT, 'data', 'strip-around.json'), 'w'))
Image.fromarray(np.array([[90, 140, 60], [200, 80, 60], [30, 70, 30]], 'u1')[out]).resize((w * 4, h * 4), 0).save('around.png')
