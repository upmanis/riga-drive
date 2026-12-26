// The outlines of all buildings of the strip to the airport with what the map knows about their surroundings, for measure-buildings.py and write-buildings.mjs.
// Usage: node tools/strip/outlines.mjs > outlines.json
import { readFileSync } from 'node:fs';
import { area } from '../geom.mjs';
import { buildings } from '../list-buildings.mjs';
import { CAR, cen, isBuilding, mergeOsm, readOsm } from '../osm.mjs';
import { PLACE } from '../places.mjs';
import { clean } from '../shared.mjs';
import { groundT } from '../terrain.mjs';

const STRIP = new Set(['vienibas', 'ulmana-bierini', 'ulmana-pleskodale', 'ulmana-west', 'airport']);
const { areas, roads, pts } = readOsm(mergeOsm(JSON.parse(readFileSync(new URL(`../../data/${PLACE.osm}`, import.meta.url))).elements));

/** streets as pieces with their rank: 3 for the gatve and other main roads, 2 for streets, 1 for driveways */
const RANK = {
  trunk: 3,
  primary: 3,
  secondary: 3,
  tertiary: 2.5,
  residential: 2,
  unclassified: 2,
  living_street: 2,
  trunk_link: 2.5,
  primary_link: 2.5,
  secondary_link: 2.5,
};
const pieces = [];
for (const w of roads) {
  if (!CAR.has(w.tags.highway) || w.tags.tunnel) continue;
  const l = pts(w);
  for (let i = 0; i + 1 < l.length; i++) pieces.push([l[i], l[i + 1], RANK[w.tags.highway] ?? 1, w.tags.name]);
}
const aprons = areas.filter(a => a.tags.aeroway === 'apron' || a.tags.aeroway === 'taxiway').map(a => a.rings[0]);
for (const w of roads) if (w.tags.aeroway) aprons.push(pts(w));

function toPiece([a, b], [x, z]) {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l));
  return Math.hypot(a[0] + t * (b[0] - a[0]) - x, a[1] + t * (b[1] - a[1]) - z);
}
/**
 * For every side of the outline: length, direction it faces in degrees from +x towards +z, distance from its middle to the nearest road of rank 1, 2 and
 * 3 in front of it, and to the nearest apron.
 */
function sides(r) {
  const near = pieces.filter(([a, b]) => {
    const [x, z] = cen(r);
    return Math.min(a[0], b[0]) < x + 260 && Math.max(a[0], b[0]) > x - 260 && Math.min(a[1], b[1]) < z + 260 && Math.max(a[1], b[1]) > z - 260;
  });
  return r
    .map((p, i) => {
      const q = r[(i + 1) % r.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 2.5) return null;
      const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
      const m = [(p[0] + q[0]) / 2 + n[0], (p[1] + q[1]) / 2 + n[1]];
      const ahead = ([a, b]) => [a, b].some(c => (c[0] - m[0]) * n[0] + (c[1] - m[1]) * n[1] > 0);
      const d = [1, 2, 3].map(k => Math.round(Math.min(999, ...near.filter(s => Math.floor(s[2]) === k && ahead(s)).map(s => toPiece(s, m)))));
      let air = 999;
      for (const a of aprons) for (let j = 0; j + 1 < a.length; j++) if (ahead([a[j], a[j + 1]])) air = Math.min(air, toPiece([a[j], a[j + 1]], m));
      return { i, l: +l.toFixed(1), deg: Math.round((Math.atan2(n[1], n[0]) * 180) / Math.PI + 360) % 360, d, air: Math.round(air) };
    })
    .filter(Boolean);
}
const districts = new Map(buildings.map(b => [b.id, b.district]));
const LEFT = 8000000048611; // a shed at the end of the left bank, which came with the strip
const out = [];
const seen = new Set();
for (const a of areas) {
  const d = districts.get(a.id);
  if (!isBuilding(a) || seen.has(a.id) || !(STRIP.has(d) || a.id === LEFT)) continue;
  seen.add(a.id);
  const rings = a.rings.map(q => clean(q));
  const r = rings[0];
  // the building stands at the height of the ground around it, see seat in tools/detail.mjs
  const h = [];
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 0.3) return;
    for (let t = 1; t < l; t += 2)
      h.push(groundT(p[0] + ((q[0] - p[0]) * t + (q[1] - p[1]) * 0.8) / l, p[1] + ((q[1] - p[1]) * t - (q[0] - p[0]) * 0.8) / l));
  });
  h.sort((x, y) => x - y);
  const c = cen(r);
  const streets = pieces
    .filter(p => p[2] >= 2 && p[3])
    .map(p => [toPiece(p, c), p[3]])
    .sort((x, y) => x[0] - y[0]);
  out.push({
    id: a.id,
    district: d,
    tags: a.tags,
    area: Math.round(Math.abs(area(r))),
    base: +(h[h.length >> 1] ?? groundT(...c)).toFixed(2),
    street: streets[0] && [Math.round(streets[0][0]), streets[0][1]],
    sides: sides(r),
    rings: rings.map(q => q.map(p => p.map(v => +v.toFixed(3)))),
  });
}
console.log(JSON.stringify(out));
