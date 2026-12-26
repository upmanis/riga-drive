// The ground where streets, squares and paths come onto a bridge: part of npm run check.
// It looks at the triangles that are drawn, and fails if one is missing on the way, or if the way drops or jumps between two steps: once a trench as wide as the canal bridge lay before the Freedom Monument.
import { readFileSync } from 'node:fs';
import { M, inPoly } from './geom.mjs';
import { isBuilding, mergeOsm, readOsm } from './osm.mjs';
import { PLACE as PL } from './places.mjs';

const STEP = 0.5,
  FAR = 9 /* metres looked at on both sides of the end of a bridge */,
  JUMP = 0.4 /* no kerb is as high as that */,
  /* Still wrong, and small: a path that leaves the ramp of the Vanšu bridge beside its outline, a footbridge at the edge of the map, and a corner of the bridge at
     Torņakalns, where the ground comes up to only a part of the deck. Take them out once they are mended. */
  KNOWN = new Set([300930402, 387312479, 8000000014442]);
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));

/** tiles: [{ i, j, ox, oz }] of T metres; fetchTile(t): what tile-worker.ts makes of it; origin: corner of the map */
export async function bridgeEnds({ tiles, fetchTile, T, origin: [X, Z] }) {
  const { areas, roads, pts } = readOsm(mergeOsm(read(PL.osm).elements)),
    two = new Map(
      Object.entries(read('bridges.json'))
        .filter(([, b]) => !b.rail)
        .flatMap(([name, b]) => b.areas.map(a => [a, name])),
    ),
    walks = [],
    ends = new Set();
  const decks = areas.filter(a => two.has(a.key)),
    open = roads.filter(w => !w.tags.tunnel && !/steps|proposed|construction/.test(w.tags.highway)),
    onBridges = open.filter(w => w.tags.bridge),
    /** the streets that begin or end at a point of the map */ from = new Map();
  for (const w of open) {
    if (w.tags.indoor) continue;
    for (const n of new Set([w.nodes[0], w.nodes.at(-1)])) from.set(n, [...(from.get(n) ?? []), w]);
  }
  const houses = areas
    .filter(b => isBuilding(b) && b.tags.building !== 'roof')
    .map(b => {
      const xs = b.rings[0].map(p => p[0]),
        zs = b.rings[0].map(p => p[1]);
      return { ring: b.rings[0], box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
    });
  const inHouse = ([x, z]) => houses.some(({ ring, box }) => x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3] && inPoly(ring, x, z));
  for (const a of decks) {
    const r = a.rings[0];
    for (const w of onBridges) {
      const l = pts(w);
      // the map cuts a street in pieces where a bridge begins, so the walk goes on along the piece that begins where this one ends
      for (const [p, q, node] of [
        [l[0], l[1], w.nodes[0]],
        [l.at(-1), l.at(-2), w.nodes.at(-1)],
      ]) {
        if (!q) continue;
        const L = Math.hypot(p[0] - q[0], p[1] - q[1]),
          u = [(p[0] - q[0]) / L, (p[1] - q[1]) / L],
          at = s => [p[0] + u[0] * s, p[1] + u[1] * s];
        if (L < 1 || !inPoly(r, ...at(-Math.min(3, L * 0.6))) || decks.some(b => inPoly(b.rings[0], ...at(3)))) continue;
        const turn = b => ((b[0] - p[0]) * u[0] + (b[1] - p[1]) * u[1]) / (Math.hypot(b[0] - p[0], b[1] - p[1]) || 1),
          next = (from.get(node) ?? [])
            .filter(o => o !== w)
            .flatMap(o => (o.nodes[0] === node ? [pts(o)] : o.nodes.at(-1) === node ? [pts(o).toReversed()] : []))
            .filter(o => o.length > 1 && turn(o[1]) > 0.5)
            .sort((a, b) => turn(b[1]) - turn(a[1]))[0];
        if (!next) continue;
        const walk = [];
        for (let s = -Math.min(FAR, L); s < 0; s += STEP) walk.push(at(s));
        for (let i = 0, gone = 0; i + 1 < next.length && gone < FAR; i++) {
          const [a, b] = [next[i], next[i + 1]],
            D = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let s = 0; s < D && gone < FAR; s += STEP, gone += STEP) walk.push([a[0] + ((b[0] - a[0]) * s) / D, a[1] + ((b[1] - a[1]) * s) / D]);
        }
        // no ground is drawn under a house
        if (walk.some(inHouse)) continue;
        walks.push({ name: two.get(a.key), way: w.id, walk });
        ends.add(two.get(a.key));
      }
    }
  }
  // the triangles of the ground under those points
  const want = new Map();
  for (const w of walks)
    w.high = w.walk.map(p => {
      const k = Math.floor((p[0] - X) / T) + ',' + Math.floor((p[1] - Z) / T),
        o = { p, y: -1e9 };
      want.set(k, [...(want.get(k) ?? []), o]);
      return o;
    });
  for (const t of tiles) {
    const list = want.get(t.i + ',' + t.j);
    if (!list) continue;
    const { head, buf, base } = await fetchTile(t),
      V = new Float32Array(buf, base + head.v, head.nv * 8),
      kind = new Uint8Array(buf, base + head.v, head.nv * 32),
      I = new Uint32Array(buf, base + head.i, head.ni);
    for (let k = 0; k < I.length; k += 3) {
      const [a, b, c] = [I[k], I[k + 1], I[k + 2]];
      if (kind[a * 32 + 27] !== M.GROUND) continue;
      const [ax, az, bx, bz, cx, cz] = [a, b, c].flatMap(q => [V[q * 8] + t.ox, V[q * 8 + 2] + t.oz]),
        area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      for (const o of list) {
        const [x, z] = o.p;
        if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue;
        const f = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / area,
          g = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / area;
        if (f < -1e-4 || g < -1e-4 || f + g > 1.0001) continue;
        o.y = Math.max(o.y, V[a * 8 + 1] * (1 - f - g) + V[b * 8 + 1] * f + V[c * 8 + 1] * g);
      }
    }
  }
  const bad = [],
    known = new Set();
  for (const { name, way, high } of walks) {
    const k = high.findIndex((o, i) => o.y < -1e8 || (i && high[i - 1].y > -1e8 && Math.abs(o.y - high[i - 1].y) > JUMP));
    if (k < 0) continue;
    if (KNOWN.has(way)) {
      known.add(way);
      continue;
    }
    const o = high[k];
    bad.push(`${name} (way ${way}) at ${o.p.map(v => v.toFixed(1))}: ${o.y < -1e8 ? 'no ground' : 'a step of ' + (o.y - high[k - 1].y).toFixed(2) + ' m'}`);
  }
  if (bad.length) throw new Error('The ground is broken where a bridge begins:\n  ' + bad.join('\n  '));
  return `${walks.length} ways onto ${ends.size} bridges have no gap${known.size ? `, but for ${known.size} known ones` : ''}`;
}
