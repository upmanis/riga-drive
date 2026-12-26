"""Adds the strip to the airport to data/osm.json, from Overture Maps instead of a map server.

Overture publishes OpenStreetMap once a month as files on Amazon S3, with the original numbers of the elements. Used on 26 December 2026, when no Overpass
server answered; tools/fetch-osm.mjs asks for the same boxes and can replace this at any time. Differences: ways are cut and joined at junctions, and the
number of lanes is missing. Those that matter are in data/strip-roads.json.

Sources: OpenStreetMap contributors (ODbL 1.0), Esri Community Maps (CC BY 4.0) and Microsoft (ODbL 1.0) for some outlines of buildings, the Latvian
address register by way of OpenAddresses (CC BY 4.0) for house numbers. Release 2026-12-16.0.

Usage: python tools/strip/read-overture.py FOLDER   (needs pyarrow and shapely 2; FOLDER keeps the downloaded parts)
"""
import json, math, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as pafs
import pyarrow.parquet as pq
import shapely
from shapely import STRtree

ROOT = Path(__file__).resolve().parents[2]
RELEASE = 'overturemaps-us-west-2/release/2026-12-16.0'
LAT, LON = 56.9515, 24.1133
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
# the boxes of tools/places.mjs without the city itself
BOXES = [tuple(map(int, m)) for m in re.findall(r'\[(-?\d+), (-?\d+), (\d+), (\d+)\]', re.search(r'const BOXES = \[(.*?)\];', (ROOT / 'tools/places.mjs').read_text(), re.S)[1])][1:]
PAD = 40
AREA = shapely.union_all([shapely.box(x - PAD, z - PAD, x + w + PAD, z + h + PAD) for x, z, w, h in BOXES])
X0, Z0, X1, Z1 = AREA.bounds
WINDOW = (LON + X0 / KX, LAT - Z1 / KZ, LON + X1 / KX, LAT - Z0 / KZ)
KINDS = [('transportation', 'segment'), ('base', 'infrastructure'), ('base', 'land'), ('base', 'land_use'), ('base', 'water'), ('buildings', 'building'), ('buildings', 'building_part'), ('addresses', 'address')]
CONTACT = re.compile(r'^contact:|(^|:)(phone|mobile|fax|email|website|url|ssid)(:|$)')
VALUE = re.compile(r'[\w.+-]+@[\w-]+\.\w|\+371[\s\d]{8}|(instagram|facebook)\.com', re.I)


def fetch(theme, kind, folder):
    to = folder / f'{kind}.parquet'
    if to.exists():
        return pq.read_table(to).to_pylist()
    opts = dict(proxy_options=os.environ['HTTPS_PROXY'], tls_ca_file_path=os.environ.get('SSL_CERT_FILE')) if os.environ.get('HTTPS_PROXY') else {}
    s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2', **opts)
    x0, y0, x1, y1 = WINDOW

    def one(path):
        f = pq.ParquetFile(s3.open_input_file(path))
        names = [f.metadata.schema.column(i).path for i in range(f.metadata.num_columns)]
        at = {k: names.index('bbox.' + k) for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        hit = []
        for g in range(f.metadata.num_row_groups):
            s = {k: f.metadata.row_group(g).column(i).statistics for k, i in at.items()}
            if s['xmin'].min <= x1 and s['xmax'].max >= x0 and s['ymin'].min <= y1 and s['ymax'].max >= y0:
                hit.append(g)
        if not hit:
            return None
        t = f.read_row_groups(hit)
        b = t['bbox'].combine_chunks()
        a = pc.and_(pc.less_equal(b.field('xmin'), x1), pc.greater_equal(b.field('xmax'), x0))
        return t.filter(pc.and_(a, pc.and_(pc.less_equal(b.field('ymin'), y1), pc.greater_equal(b.field('ymax'), y0))))

    files = [f.path for f in s3.get_file_info(pafs.FileSelector(f'{RELEASE}/theme={theme}/type={kind}/'))]
    with ThreadPoolExecutor(12) as pool:
        parts = [t for t in pool.map(one, files) if t is not None]
    table = pa.concat_tables(parts, promote_options='permissive')
    pq.write_table(table, to)
    return table.to_pylist()


def metres(g):
    return shapely.transform(shapely.from_wkb(g), lambda c: np.c_[(c[:, 0] - LON) * KX, -(c[:, 1] - LAT) * KZ])


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    data = {k: fetch(t, k, folder) for t, k in KINDS}
    path = ROOT / 'data/osm.json'
    osm = json.loads(path.read_text())
    osm['elements'] = [e for e in osm['elements'] if not e.get('strip')]
    out, seen = [], {(e['type'], e['id']) for e in osm['elements']}
    node_at = {(round(e['lon'] * 1e7), round(e['lat'] * 1e7)): e['id'] for e in osm['elements'] if e['type'] == 'node'}
    old_nodes = len(node_at)
    lanes = json.loads((ROOT / 'data/strip-roads.json').read_text()) if (ROOT / 'data/strip-roads.json').exists() else {}
    next_id = [8 * 10**12]

    def fresh():
        next_id[0] += 1
        return next_id[0]

    def spans(r):
        """the original ways of a street: number and the part of it, from 0 to 1"""
        for s in r['sources']:
            m = re.match(r'w(\d+)', s['record_id'] or '')
            if s['dataset'] == 'OpenStreetMap' and m:
                yield int(m[1]), *(s['between'] or (0, 1))

    def clean(tags):
        return {k: v for k, v in tags.items() if v is not None and not CONTACT.search(k) and not VALUE.search(v)}

    def add(e):
        seen.add((e['type'], e['id']))
        out.append({**e, 'strip': 1})

    def node(lon, lat, tags=None, id=None):
        k = (round(lon * 1e7), round(lat * 1e7))
        n = node_at.get(k)
        if n is None:
            n = id if id and ('node', id) not in seen else fresh()
            node_at[k] = n
            add({'type': 'node', 'id': n, 'lat': round(lat, 7), 'lon': round(lon, 7), **({'tags': tags} if tags else {})})
        return n

    def ref(r):
        """kind and number in OpenStreetMap: ('w', 123)"""
        for s in r['sources']:
            m = re.match(r'([nwr])(\d+)', s['record_id'] or '')
            if s['dataset'] == 'OpenStreetMap' and m:
                return m[1], int(m[2])
        return None, None

    def near(r):
        return AREA.intersects(metres(r['geometry']))

    def way(coords, tags, id=None):
        if not id or ('way', id) in seen:
            id = fresh()
        nodes = [node(*c[:2]) for c in coords]
        nodes = [n for i, n in enumerate(nodes) if not i or n != nodes[i - 1]]
        if len(nodes) > 1:
            add({'type': 'way', 'id': id, 'nodes': nodes, **({'tags': tags} if tags else {})})
        return id

    def shape(g, tags, kind, id):
        """a polygon as a closed way, or as a relation if it has holes or several parts"""
        polys = list(g.geoms) if hasattr(g, 'geoms') else [g]
        if len(polys) == 1 and not polys[0].interiors:
            way(polys[0].exterior.coords, tags, id if kind == 'w' else None)
            return
        members = []
        for p in polys:
            members.append({'type': 'way', 'ref': way(p.exterior.coords, None), 'role': 'outer'})
            members += [{'type': 'way', 'ref': way(r.coords, None), 'role': 'inner'} for r in p.interiors]
        add({'type': 'relation', 'id': id if kind == 'r' and ('relation', id) not in seen else fresh(), 'members': members, 'tags': {**tags, 'type': 'multipolygon'}})

    # points first, so that a crossing or a light on a street keeps its number and tags
    flat = [r for k in ('infrastructure', 'land', 'land_use', 'water') for r in data[k]]
    for r in flat:
        g = shapely.from_wkb(r['geometry'])
        if g.geom_type == 'Point' and near(r):
            k, id = ref(r)
            if k == 'n' and ('node', id) not in seen:
                node(g.x, g.y, clean(dict(r['source_tags'] or {})), id)

    # streets, paths and tracks
    def rule(l, t, get):
        for v in l or []:
            a, b = v['between'] or (0, 1)
            if a <= t <= b:
                yield get(v)

    known = 0
    for r in data['segment']:
        if r['subtype'] == 'water' or not near(r):
            continue
        ids = [int(m[1]) for s in r['sources'] for m in [re.match(r'w(\d+)', s['record_id'] or '')] if s['dataset'] == 'OpenStreetMap' and m]
        if any(('way', i) in seen and i < 8 * 10**12 and i in old_ways for i in ids):
            known += 1
            continue
        cuts = {0, 1}
        for l in ('road_flags', 'rail_flags', 'level_rules', 'road_surface', 'width_rules'):
            for v in r[l] or []:
                cuts |= set(v['between'] or ())
        for i, a, b in spans(r):
            if str(i) in lanes:
                cuts |= {a, b}
        g = shapely.from_wkb(r['geometry'])
        m = shapely.transform(g, lambda c: np.c_[(c[:, 0] - LON) * KX, -(c[:, 1] - LAT) * KZ])
        c, at = list(g.coords), [0]
        for a, b in zip(m.coords, m.coords[1:]):
            at.append(at[-1] + math.dist(a, b))
        total = at[-1] or 1
        # a cut lies at a corner of the street, as both come from ways of the map
        corners = sorted({min(range(len(at)), key=lambda i: abs(at[i] / total - q)) for q in cuts})
        first = ids[0] if ids else None
        for a, b in zip(corners, corners[1:]):
            t = (at[a] + at[b]) / 2 / total
            flags = {f for l in ('road_flags', 'rail_flags') for v in rule(r[l], t, lambda v: v['values']) for f in v}
            kind = r['class']
            if kind == 'unknown' or 'is_abandoned' in flags or 'is_disused' in flags:
                continue
            tags = {}
            if r['subtype'] == 'rail':
                tags['railway'] = {'standard_gauge': 'rail'}.get(kind, kind)
            else:
                tags['highway'] = 'construction' if 'is_under_construction' in flags else kind + ('_link' if r['subclass'] == 'link' or 'is_link' in flags else '')
                sub = {'sidewalk': ('footway', 'sidewalk'), 'crosswalk': ('footway', 'crossing'), 'driveway': ('service', 'driveway'), 'parking_aisle': ('service', 'parking_aisle'), 'alley': ('service', 'alley'), 'cycle_crossing': ('cycleway', 'crossing')}.get(r['subclass'])
                if sub:
                    tags[sub[0]] = sub[1]
            if r['names'] and r['names']['primary']:
                tags['name'] = r['names']['primary']
            if 'is_bridge' in flags:
                tags['bridge'] = 'yes'
            if 'is_tunnel' in flags:
                tags['tunnel'] = 'yes'
            if 'is_covered' in flags:
                tags['covered'] = 'yes'
            if 'is_indoor' in flags:
                tags['indoor'] = 'yes'
            for v in rule(r['level_rules'], t, lambda v: v['value']):
                if v:
                    tags['layer'] = str(v)
            for v in rule(r['road_surface'], t, lambda v: v['value']):
                if v not in ('unknown', None):
                    tags['surface'] = {'paved': 'asphalt', 'dirt': 'ground'}.get(v, v)
            for v in rule(r['width_rules'], t, lambda v: v['value']):
                tags['width'] = f'{v:g}'
            turn = False
            for v in r['access_restrictions'] or []:
                w = v['when'] or {}
                if v['access_type'] != 'denied' or v['between'] or any(w.get(k) for k in ('during', 'using', 'recognized', 'vehicle')):
                    continue
                if w.get('heading') and (not w.get('mode') or 'motor_vehicle' in w['mode'] or 'car' in w['mode']):
                    tags['oneway'] = 'yes'
                    turn = w['heading'] == 'forward'
                elif not w.get('heading') and not w.get('mode'):
                    tags['access'] = 'no'
            line = c[a:b + 1]
            id = first
            first = None
            for i, u, v in spans(r):
                if u <= t <= v:
                    tags.update(lanes.get(str(i), {}))  # null takes a tag away, see clean
            way(line[::-1] if turn else line, clean(tags), id)

    # buildings with their numbers, then everything else that has an extent
    houses = [(r, metres(r['geometry'])) for r in data['building']]
    houses = [(r, g) for r, g in houses if AREA.intersects(g) and not r['is_underground']]
    old = [shapely.Polygon(p) for p in old_buildings(osm)]
    tree = STRtree(old)
    points = [metres(a['geometry']) for a in data['address']]
    found = STRtree(points)
    sides = STRtree([g for _, g in houses])
    skipped = 0
    for n, (r, g) in enumerate(houses):
        k, id = ref(r)
        if ('way' if k == 'w' else 'relation', id) in seen:
            continue
        if k is None:
            # an outline from another source only where the map has none
            hit = [houses[j][1] for j in sides.query(g) if j != n and ref(houses[j][0])[0]] + [old[j] for j in tree.query(g)]
            if any(h.intersection(g).area > .1 * min(h.area, g.area) for h in hit) or g.area < 25:
                skipped += 1
                continue
        tags = {'building': r['class'] or 'yes'}
        if r['names'] and r['names']['primary']:
            tags['name'] = r['names']['primary']
        if r['num_floors']:
            tags['building:levels'] = str(r['num_floors'])
        height = next((s for s in r['sources'] if s['property'] == '/properties/height'), None)
        if r['height'] and not height:
            tags['height'] = f"{r['height']:g}"
        for a, b in (('roof_shape', 'roof:shape'), ('facade_color', 'building:colour'), ('roof_color', 'roof:colour'), ('facade_material', 'building:material')):
            if r[a]:
                tags[b] = r[a]
        inside = [data['address'][j] for j in found.query(g, predicate='contains')]
        if inside and g.area < 6000:
            a = min(inside, key=lambda a: (len(a['number'] or ''), a['number'] or ''))
            if a['number']:
                tags['addr:housenumber'] = a['number']
            if a['street']:
                tags['addr:street'] = a['street']
        shape(shapely.from_wkb(r['geometry']), clean(tags), k, id)
    for r in data['building_part']:
        k, id = ref(r)
        if k and near(r) and ('way' if k == 'w' else 'relation', id) not in seen:
            tags = {'building:part': 'yes'}
            for a, b in (('num_floors', 'building:levels'), ('height', 'height'), ('min_height', 'min_height'), ('min_floor', 'building:min_level'), ('roof_shape', 'roof:shape')):
                if r[a]:
                    tags[b] = f'{r[a]:g}' if not isinstance(r[a], str) else r[a]
            shape(shapely.from_wkb(r['geometry']), tags, k, id)
    for r in flat:
        g = shapely.from_wkb(r['geometry'])
        if g.geom_type == 'Point' or not near(r):
            continue
        k, id = ref(r)
        tags = clean(dict(r['source_tags'] or {}))
        if not k or ('way' if k == 'w' else 'relation', id) in seen or 'highway' in tags and g.geom_type != 'Polygon' or tags.get('boundary') or tags.get('aeroway') == 'aerodrome':
            continue
        if g.geom_type == 'LineString':
            way(g.coords, tags, id if k == 'w' else None)
        elif g.geom_type in ('Polygon', 'MultiPolygon'):
            shape(g, tags, k, id)

    osm['elements'] += out
    path.write_text(json.dumps(osm, ensure_ascii=False, separators=(',', ':')))
    count = lambda t: sum(e['type'] == t for e in out)
    print(f'{count("node")} points, {count("way")} ways, {count("relation")} relations; {known} streets were there already, {skipped} outlines left out; {path.stat().st_size / 1e6:.1f} MB')


old_ways = {e['id'] for e in json.loads((ROOT / 'data/osm.json').read_text())['elements'] if e['type'] == 'way' and not e.get('strip')}


def old_buildings(osm):
    at = {e['id']: ((e['lon'] - LON) * KX, -(e['lat'] - LAT) * KZ) for e in osm['elements'] if e['type'] == 'node'}
    for e in osm['elements']:
        if e['type'] == 'way' and (e.get('tags') or {}).get('building') and len(e['nodes']) > 3:
            yield [at[n] for n in e['nodes'] if n in at]


if __name__ == '__main__':
    main()
