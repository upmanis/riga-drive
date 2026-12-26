"""Writes data/strip-pieces.json: which original ways of OpenStreetMap each larger street of the strip holds, and the number of the point where each ends.

Overture Maps joins ways and data/osm.json has them joined, but lanes change where one original way ends and the next begins. Run this again after
tools/strip/read-overture.py. tools/strip/roads.mjs reads the result.

Usage: python tools/strip/match-pieces.py FOLDER   (the folder with segment.parquet, needs pyarrow and shapely 2)
"""
import json, math, sys
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import shapely
from shapely import STRtree

ROOT = Path(__file__).resolve().parents[2]
LAT, LON = 56.9515, 24.1133
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
KINDS = {k + s for k in ('trunk', 'primary', 'secondary', 'tertiary') for s in ('', '_link')}


def metres(g):
    return shapely.transform(g, lambda c: np.c_[(c[:, 0] - LON) * KX, -(c[:, 1] - LAT) * KZ])


osm = json.loads((ROOT / 'data/osm.json').read_text())['elements']
at = {e['id']: (e['lon'], e['lat']) for e in osm if e['type'] == 'node'}
segments = [r for r in pq.read_table(Path(sys.argv[1]) / 'segment.parquet').to_pylist() if r['subtype'] == 'road']
lines = [metres(shapely.from_wkb(r['geometry'])) for r in segments]
tree = STRtree(lines)
out = {}
for e in osm:
    if e['type'] != 'way' or not e.get('strip') or (e.get('tags') or {}).get('highway') not in KINDS:
        continue
    line = metres(shapely.LineString([at[n] for n in e['nodes']]))
    c = list(line.coords)
    hit = [j for j in tree.query(line) if lines[j].buffer(.05).covers(line)]
    if not hit:
        continue
    j = min(hit, key=lambda j: lines[j].length)
    total = lines[j].length
    a, b = (lines[j].project(shapely.Point(p)) for p in (c[0], c[-1]))
    parts = []
    for s in segments[j]['sources']:
        if not (s['record_id'] or '').startswith('w'):
            continue
        u, v = (q * total for q in s['between'] or (0, 1))
        lo, hi = max(min(a, b), u), min(max(a, b), v)
        if hi - lo >= .5:
            parts.append(((a - lo if a > b else hi - a), int(s['record_id'][1:].split('@')[0])))
    along = [0]
    for p, q in zip(c, c[1:]):
        along.append(along[-1] + math.dist(p, q))
    row, last = [], 0
    for end, i in sorted(parts):
        k = min(range(len(along)), key=lambda k: abs(along[k] - end))
        if k > last:
            row.append([i, e['nodes'][k]])
            last = k
    if row:
        row[-1][1] = e['nodes'][-1]
        out[e['id']] = row
(ROOT / 'data/strip-pieces.json').write_text('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(out.items())) + '\n}\n')
print(len(out), 'streets,', sum(len(v) > 1 for v in out.values()), 'of more than one way')
