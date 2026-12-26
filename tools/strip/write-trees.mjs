// Makes data/strip-trees.bin of the crowns that find-trees.py found in the laser scan of 2016 and tree-kinds.py told apart: the trees and bushes along the
// road to the airport.
// Left out is what cannot stand there now: on or beside roads, paths, tracks, buildings, car parks and the airfield, all as the map has them today.
// Usage: node tools/strip/write-trees.mjs WORKDIR --boxes    writes the area for find-trees.py
//        node tools/strip/write-trees.mjs WORKDIR            reads WORKDIR/crowns-kinds.csv and writes data/strip-trees.bin
// The file is read by tools/strip-trees.mjs, which says what is in it.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { onAirfield } from '../airfield.mjs';
import { inPoly, rng } from '../geom.mjs';
import { isBuilding, mergeOsm, readOsm } from '../osm.mjs';
import { PLACE } from '../places.mjs';
import { roadW } from '../roads-width.mjs';
import { KINDS, STEP, inStrip, mappedTrees } from '../strip-trees.mjs';
import { spans } from '../terrain.mjs';

const work = process.argv[2];
if (process.argv.includes('--boxes')) {
  writeFileSync(work + '/boxes.json', JSON.stringify(PLACE.boxes.slice(1)));
  process.exit();
}
const crowns = readFileSync(work + '/crowns-kinds.csv', 'utf8')
  .trim()
  .split('\n')
  .map(l => {
    const [x, z, h, w, light, full, , needle] = l.split(',').map(Number);
    return { x, z, h, w, light, full, needle: needle > 0 };
  });
const map = readOsm(mergeOsm(JSON.parse(readFileSync(new URL('../../data/osm.json', import.meta.url))).elements));

/** things in squares of 32 m, to find those near a point */
class Near {
  cells = new Map();
  put(o, [x0, z0, x1, z1]) {
    for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++)
      for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) {
        const k = i * 65536 + j;
        this.cells.get(k)?.push(o) ?? this.cells.set(k, [o]);
      }
  }
  /** all in the square of the point; what reaches further was put in with a margin */
  at(x, z) {
    return this.cells.get(Math.floor(x / 32) * 65536 + Math.floor(z / 32)) ?? [];
  }
}
const toLine = ([a, b], x, z) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};
const boxOf = (l, m) => [
  Math.min(...l.map(p => p[0])) - m,
  Math.min(...l.map(p => p[1])) - m,
  Math.max(...l.map(p => p[0])) + m,
  Math.max(...l.map(p => p[1])) + m,
];
const lines = new Near(),
  polys = new Near();
/** half the width of what must stay free along a line of the map, or nothing */
const clear = t => {
  if (t.highway && t.area !== 'yes') {
    if (t.tunnel === 'yes' || /^(proposed|razed|platform|elevator)$/.test(t.highway)) return 0;
    if (/^(footway|path|cycleway|steps|pedestrian|bridleway|corridor)$/.test(t.highway)) return 1.6;
    if (t.highway === 'track') return 2;
    return roadW(t) / 2 + (/^(trunk|primary|motorway)/.test(t.highway) ? 2 : 1);
  }
  if (/^(rail|construction|light_rail)$/.test(t.railway ?? '')) return 4.5;
  if (t.railway === 'tram') return 3;
  if (t.aeroway === 'taxiway' || t.aeroway === 'runway') return 25;
  if (t.barrier === 'hedge') return -1.2; // only bushes: the hedge is there already
  if (t.barrier === 'guard_rail' || t.barrier === 'wall') return 0.5;
};
for (const w of map.Wy.values()) {
  const r = clear(w.tags),
    l = r ? map.pts(w) : [];
  for (let i = 1; i < l.length; i++) lines.put({ s: [l[i - 1], l[i]], r }, boxOf([l[i - 1], l[i]], Math.abs(r)));
}
const what = t =>
  isBuilding({ tags: t }) || t.building
    ? 'building'
    : /^(apron|helipad)$/.test(t.aeroway ?? '') ||
        t.natural === 'water' ||
        t.leisure === 'pitch' ||
        t.leisure === 'swimming_pool' ||
        t.landuse === 'construction'
      ? 'no'
      : t.amenity === 'parking' || t.amenity === 'parking_space' || t.amenity === 'fuel'
        ? 'parking'
        : t.highway || t.railway === 'platform'
          ? 'no'
          : t.natural === 'wood' || t.landuse === 'forest'
            ? 'wood'
            : null;
for (const a of map.areas) {
  const k = what(a.tags);
  if (k && a.tags.location !== 'underground' && !(+a.tags.layer < 0)) polys.put({ k, r: a.rings, t: a.tags }, boxOf(a.rings[0], 6));
}
const toRing = (r, x, z) => r.reduce((d, p, i) => Math.min(d, toLine([p, r[(i + 1) % r.length]], x, z)), 1e9);
const inArea = (r, x, z) => inPoly(r[0], x, z) && !r.slice(1).some(h => inPoly(h, x, z));

const left = {},
  out = why => {
    left[why] = (left[why] ?? 0) + 1;
    return false;
  };
const every = new Near();
for (const c of crowns) every.put(c, [c.x - 15, c.z - 15, c.x + 15, c.z + 15]);
const lamps = new Near();
for (const n of map.N.values())
  if (/^(street_lamp|traffic_signals)$/.test(n.tags.highway ?? '') || n.tags.power || n.tags.man_made === 'mast') lamps.put(n.p, boxOf([n.p], 2));

let list = crowns.filter(c => {
  const { x, z, h } = c,
    bush = h < 3;
  if (!inStrip(x, z)) return out('old city');
  if (h > 4 && c.w < 1.3) return out('thin: a mast or a wire');
  // tall, narrow and alone: a floodlight mast or a crane. On the orthophoto of the airport nearly all such are
  if (h > 10 && c.w < h / 4 && every.at(x, z).filter(o => o !== c && o.h > 5 && Math.hypot(o.x - x, o.z - z) < 15).length < 2)
    return out('alone and narrow: a mast or a crane');
  if (onAirfield([x, z])) return out('airfield');
  if (spans(x, z)) return out('bridge');
  for (const { s, r } of lines.at(x, z)) if ((r > 0 || bush) && toLine(s, x, z) < Math.abs(r)) return out('road, path or track');
  if (lamps.at(x, z).some(p => Math.hypot(p[0] - x, p[1] - z) < 1.3)) return out('lamp or mast');
  c.room = 9;
  for (const { k, r, t } of polys.at(x, z)) {
    const inside = inArea(r, x, z);
    if (k === 'wood') {
      if (inside) c.leaf = t.leaf_type ?? c.leaf;
      continue;
    }
    if (k === 'no' && inside) return out('water, building site, square or apron');
    if (k === 'building') {
      const d = inside ? 0 : toRing(r[0], x, z);
      if (d < 1) return out('building');
      c.room = Math.min(c.room, d);
    }
    // cars look like bushes in the scan; a thicket in a car park was cut for it, a few trees on its islands were not
    if (
      k === 'parking' &&
      inside &&
      (bush || (toRing(r[0], x, z) > 2 && every.at(x, z).filter(o => o.h > 3 && Math.hypot(o.x - x, o.z - z) < 10).length > 5))
    )
      return out('car park');
  }
  if (bush && c.w < 1.2) return out('too small');
  return true;
});

// ---------- what kind of tree ----------
// Conifer or not comes from tree-kinds.py. Pine or spruce goes by the shape of the crown, birch or another broadleaved tree by chance where the crown is
// narrow and its echoes dark enough for a birch.
const grid = new Near();
for (const c of list) grid.put(c, [c.x - 9, c.z - 9, c.x + 9, c.z + 9]);
const around = (c, r) => grid.at(c.x, c.z).filter(o => o !== c && !o.gone && Math.hypot(o.x - c.x, o.z - c.z) < r);
for (const [n, c] of list.entries()) {
  const R = rng(1 + ((n * 7919) % 2147483629)),
    needle = c.leaf === 'needleleaved' || (c.leaf !== 'broadleaved' && c.needle);
  c.kind =
    c.h < 3
      ? needle
        ? 'green'
        : 'bush'
      : needle
        ? c.h < 7 || c.full < 0.67 || R() < 0.1
          ? 'spruce'
          : 'pine'
        : c.h > 6 && c.w < c.h * 0.42 && c.light < 30 && R() < 0.6
          ? 'birch'
          : 'leaf';
}

// ---------- trees of the map: they stay where they are and take the measured size ----------
const known = mappedTrees(map),
  sized = [];
for (const m of known) {
  if (m.row) continue;
  const c = around({ x: m.x, z: m.z }, 5)
    .filter(o => o.h >= 2.5 && Math.hypot(o.x - m.x, o.z - m.z) < Math.max(2.5, o.w / 2))
    .sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
  if (!c) continue;
  c.gone = true;
  const t = map.N.get(m.id).tags,
    kind =
      t.leaf_type === 'needleleaved'
        ? c.kind === 'spruce'
          ? 'spruce'
          : 'pine'
        : t.genus === 'Betula'
          ? 'birch'
          : t.leaf_type || t.genus
            ? 'leaf'
            : c.kind === 'bush'
              ? 'leaf'
              : c.kind;
  sized.push({ ...c, x: m.x, z: m.z, kind, room: 9, mapped: true });
}
// rows are only a line on the map: the trees of the scan are where the trees are, and strip-trees.mjs fills the gaps between them

// ---------- woods: thinned where only trees are seen from outside ----------
list = list.filter(c => !c.gone);
for (const c of list) {
  const by = around(c, 9).filter(o => o.h > 5),
    sides = new Set(by.map(o => Math.floor(((Math.atan2(o.z - c.z, o.x - c.x) + Math.PI) / 6.2832) * 6) % 6));
  c.ring = sides.size;
}
for (const c of list) {
  const by = around(c, 9).filter(o => o.h > 5);
  c.inner = c.ring >= 5 && by.length > 4 && by.every(o => o.ring >= 4);
}
for (const c of [...list].sort((a, b) => b.h - a.h || a.x - b.x)) {
  const space = c.kind === 'bush' ? 1.6 : c.inner ? 5.2 : 2.2;
  if ([...around(c, space)].some(o => o.kept)) c.gone = true;
  else c.kept = true;
}
const thinned = list.filter(c => c.gone).length;
list = [...list.filter(c => !c.gone), ...sized];
list.sort((a, b) => a.x - b.x || a.z - b.z);

// ---------- the file ----------
const n = list.length,
  [X, Z] = [PLACE.x0, PLACE.z0],
  C = [new Uint16Array(n), new Uint16Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)],
  stats = {};
list.forEach((c, i) => {
  // a crown does not go into a wall
  const w = Math.min(c.w * (c.inner ? 1.25 : 1.05), 2 * (c.room + 0.6), 18);
  C[0][i] = Math.round((c.x - X) / STEP);
  C[1][i] = Math.round((c.z - Z) / STEP);
  C[2][i] = Math.min(255, Math.round(c.h * 6));
  C[3][i] = Math.min(255, Math.round(w * 12));
  C[4][i] = KINDS.indexOf(c.kind) + (c.inner ? 16 : 0) + (c.mapped ? 32 : 0);
  stats[c.kind] = (stats[c.kind] ?? 0) + 1;
});
// places are kept as steps from the one before, byte by byte, which packs better
for (let i = n - 1; i > 0; i--) C[0][i] -= C[0][i - 1];
const bytes = a => {
  const b = Buffer.from(a.buffer);
  return a.BYTES_PER_ELEMENT === 1 ? b : Buffer.concat([0, 1].map(k => Buffer.from(b.filter((_, i) => i % 2 === k))));
};
const count = Buffer.alloc(4);
count.writeUInt32LE(n);
const file = Buffer.concat([count, deflateRawSync(Buffer.concat(C.map(bytes)), { level: 9 })]);
writeFileSync(new URL('../../data/strip-trees.bin', import.meta.url), file);
console.log(crowns.length, 'crowns, left out', JSON.stringify(left), 'thinned', thinned, 'on the map', known.length, 'measured', sized.length);
console.log(n, 'written', JSON.stringify(stats), 'inner', list.filter(c => c.inner).length, file.length, 'bytes');
if (process.argv.includes('--csv'))
  writeFileSync(work + '/kept.csv', list.map(c => [c.x, c.z, c.h, c.w, KINDS.indexOf(c.kind), +!!c.inner].join()).join('\n'));
