// Walls where the ground goes straight up: the ends and the sides of bridge ramps, the ground under a deck where it comes up to it, retaining walls.
// The height map has only one height per square metre there, so without them a car that drives into such a side is lifted to the top of it at once.
// They stop only whoever is below (level 2, see `near` in src/world.ts); a car at the top may still drive over the edge.
import { CAR } from '../osm.mjs';
import { inside } from '../shared.mjs';
import { roadW } from '../roads-width.mjs';
import { groundT, lowT } from '../terrain.mjs';

/** as in src/world.ts: with less room than this below a deck, a car there would stand on it */ const UNDER = 1.6;
/** metres up within one metre that are a wall: near a bridge, and elsewhere, where steep grass must stay open to people on foot */
const SHEER = 0.6,
  BANK = 1.2;
/** no path goes up more than this within a metre: where the map draws one over it, the wall stays */ const PATH = 1.5;
/** somebody this much higher than the foot of the wall is not stopped any more:
 * less than the middle of a car whose front wheels are over the edge */
const FOOT = 0.45;

/** metres before a wall where the ground is looked at */ const NEAR = 4;

/** the ground for somebody who comes from below */
const from = (x, z) => {
  const low = lowT(x, z),
    top = groundT(x, z);
  return low !== undefined && top - low > UNDER ? low : top;
};

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function drops(tile) {
  const { Wy, pts, job, samp, sWater, sBld, segs, kind, addSeg, segL } = tile,
    [X, Z, W, D] = job.core,
    ways = climbs(Wy, pts, [X - 12, Z - 12, X + W + 12, Z + D + 12]);
  let n = 0;
  for (let z = Z; z < Z + D; z++)
    for (let x = X; x < X + W; x++) {
      if (!inside([x + 0.5, z + 0.5], 2)) continue;
      const at = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]],
        h = at.map(p => from(...p)),
        step = Math.max(...h.map((v, k) => Math.abs(v - h[(k + 1) % 4])));
      if (step < SHEER || (step < BANK && !at.some(p => lowT(...p) !== undefined))) continue;
      const foot = Math.min(...h),
        below = at[h.indexOf(foot)];
      if (samp(sWater, ...below) > 0.5 || samp(sBld, x + 0.5, z + 0.5) > 1) continue; // nobody drives in the river or inside a house
      const top = Math.max(...h),
        mid = (foot + top) / 2,
        cut = [];
      // the ground often dips right at the wall: a car that comes near stands higher than its foot
      let before = foot;
      for (let b = -NEAR; b <= NEAR + 1; b++)
        for (let a = -NEAR; a <= NEAR + 1; a++) {
          const y = from(x + a, z + b);
          if (y < mid) before = Math.max(before, y);
        }
      const reach = Math.max(foot + FOOT, Math.min(before + FOOT, mid));
      at.forEach((p, k) => {
        const q = at[(k + 1) % 4],
          [a, b] = [h[k] - mid, h[(k + 1) % 4] - mid];
        if (a > 0 !== b > 0) cut.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
      });
      for (let k = 0; k + 1 < cut.length; k += 2) {
        const [a, b] = [cut[k], cut[k + 1]],
          m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
        if (step < PATH && ways.some(w => Math.hypot(w.x - m[0], w.z - m[1]) < w.r && Math.abs(w.y - mid) < 1)) continue;
        addSeg(a, b);
        kind(segs, 0);
        segL.push([segs.length / 4 - 1, 2, +(reach + UNDER).toFixed(2)]);
        n++;
      }
    }
  return n;
}

/** Where a road, a path or stairs really go up such a side, as on a ramp: there it stays open.
 * The map does not say whether a way begins on a deck or below it, so each is followed from both, and only what goes up either way counts. */
function climbs(Wy, pts, box) {
  const out = [];
  for (const w of Wy.values()) {
    const t = w.tags;
    if (!t.highway || (t.tunnel && t.tunnel !== 'no') || +t.layer < 0 || t.covered === 'yes') continue;
    const l = pts(w),
      r = (CAR.has(t.highway) ? roadW(t) / 2 : 1.2) + 0.5,
      [above, below] = [true, false].map(up => follow(l, box, up));
    for (const [k, c] of above) if (below.has(k) && Math.abs(below.get(k).y - c.y) < 0.3) out.push({ ...c, r });
  }
  return out;
}

/** the steep places along a line, by their number, for somebody who begins on the upper or the lower level */
function follow(l, [x0, z0, x1, z1], up) {
  const out = new Map(),
    STEP = 0.5;
  let y,
    n = 0;
  for (let i = 1; i < l.length; i++) {
    const [p, q] = [l[i - 1], l[i]],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let s = 0; s < L; s += STEP) {
      const x = p[0] + ((q[0] - p[0]) * s) / L,
        z = p[1] + ((q[1] - p[1]) * s) / L;
      n++;
      if (x < x0 || z < z0 || x > x1 || z > z1) {
        y = undefined;
        continue;
      }
      const top = groundT(x, z),
        low = lowT(x, z) ?? top,
        now = y === undefined ? (up ? top : low) : Math.abs(top - y) <= Math.abs(low - y) ? top : low;
      if (y !== undefined && Math.abs(now - y) > SHEER * STEP * 0.6) out.set(n, { x, z, y: (now + y) / 2 });
      y = now;
    }
  }
  return out;
}
