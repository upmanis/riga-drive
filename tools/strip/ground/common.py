# What the steps of ../classify-ground.py share: the boxes of the strip, as in tools/places.mjs, and the way from metres of the map to the Latvian grid.
import json
import math
import os
import re

import numpy as np
from pyproj import Transformer
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
KX = 111320 * math.cos(math.radians(56.9515))
KZ = 111132
R = 2  # cells per metre while working
MARGIN = 32  # metres around a box, so that filters know what goes on beside it

TO_GRID = Transformer.from_crs(4326, 3059, always_xy=True)
FROM_GRID = Transformer.from_crs(3059, 4326, always_xy=True)


def boxes():
    text = open(os.path.join(ROOT, 'tools', 'places.mjs')).read()
    rows = re.search(r'const BOXES = \[\n(.*?)\n\];', text, re.S)[1].split('\n')
    return [[int(v) for v in re.match(r'\s*\[([^\]]*)\]', row)[1].split(',')] for row in rows]


STRIP = boxes()[1:]  # the first box is the old city, which stays as it is


def window(box):
    """x, z of the corner and columns, rows of a box with its margin"""
    x, z, w, h = box
    return x - MARGIN, z - MARGIN, (w + 2 * MARGIN) * R, (h + 2 * MARGIN) * R


def to_grid(x, z):
    return TO_GRID.transform(24.1133 + x / KX, 56.9515 - z / KZ)


def from_grid(e, n):
    lon, lat = FROM_GRID.transform(e, n)
    return (lon - 24.1133) * KX, -(lat - 56.9515) * KZ
