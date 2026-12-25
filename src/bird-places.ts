// Where the birds of Riga are: a few everywhere, many round the Central Station, the bus station and along the Daugava.
// Worked out from the place on the map alone, so that the same corner has the same flocks each time.
import { GULL, PIGEON } from './bird-model';
import { clamp } from './math';
import type { World } from './world';

/** metres along one side of the squares that flocks are dealt out to */ export const SQUARE = 32;
/** level of the Daugava, as `water` in data/terrain.json */ export const RIVER = 0.41;
/** Where people drop crumbs. Metres on the map; the birds are thickest up to half of r, and as few as elsewhere beyond it. */
const CRUMBS = [
  { name: 'Central Station', x: 404, z: 517, r: 210 },
  { name: 'bus station', x: 78, z: 721, r: 170 },
];

/** ground: they walk about; water: they swim; air: they circle and do not come down */
export type Home = 'ground' | 'water' | 'air';
export interface Flock {
  x: number;
  y: number;
  z: number;
  /** metres they keep within */ r: number;
  kind: number;
  home: Home;
  /** a place for each bird */ at: [number, number][];
}

const soft = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** The same numbers every time for the same square. */
function dice(i: number, j: number) {
  let s = Math.imul(i, 0x1f123bb5) ^ Math.imul(j, 0x5f356495) ^ 0x2545f491;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const wet = (W: World, x: number, z: number) => W.field(2, x, z) > 0.5;

/** 0 to 1: how close a station is */
export const crumbs = (x: number, z: number) => Math.max(...CRUMBS.map(c => soft(c.r, c.r / 2, Math.hypot(x - c.x, z - c.z))));
/** 0 to 1: how close the river is. It is told from the canal and the ponds by its size: how much of two wide circles is water. */
export function river(W: World, x: number, z: number) {
  let n = 0;
  for (const r of [60, 120])
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI;
      n += +wet(W, x + Math.sin(a) * r, z + Math.cos(a) * r);
    }
  return soft(0.12, 0.32, n / 24);
}
/** Can one go straight from one place to the other, without a wall between? */
export function clear(W: World, x0: number, z0: number, x1: number, z1: number, y?: number) {
  const l = Math.hypot(x1 - x0, z1 - z0);
  return l < 0.01 || W.ray(x0, z0, (x1 - x0) / l, (z1 - z0) / l, l + 0.15, y) >= l + 0.15;
}

/** The flocks of one square; the 120 m around it must be loaded. */
export function flocksOf(W: World, i: number, j: number): Flock[] {
  const rnd = dice(i, j),
    mx = (i + 0.5) * SQUARE,
    mz = (j + 0.5) * SQUARE,
    busy = crumbs(mx, mz),
    bank = river(W, mx, mz),
    out: Flock[] = [],
    spot = (): [number, number] => [(i + rnd()) * SQUARE, (j + rnd()) * SQUARE];
  // on the ground
  for (let n = Math.floor(0.45 + busy * 1.1 + bank * 1.6 + rnd()); n > 0; n--) {
    const kind = rnd() < 0.5 + busy * 0.12 - bank * 0.2 ? PIGEON : GULL,
      size = Math.round(3 + rnd() * 3 + rnd() * (busy * 9 + bank * 6)),
      f = ground(W, spot, rnd, kind, size);
    if (f) out.push(f);
  }
  // on the river, and in the air
  if (bank > 0.9 && rnd() < 0.4) {
    const [x, z] = spot();
    if ([-5, 0, 5].every(a => [-5, 0, 5].every(b => W.field(2, x + a, z + b) > 3)))
      out.push(scatter(W, { x, y: RIVER, z, r: 4.5, kind: GULL, home: 'water', at: [] }, 2 + Math.floor(rnd() * 5), rnd));
  }
  if (rnd() < 0.07 + bank * 0.2 + busy * 0.12) {
    const [x, z] = spot();
    out.push({ x, y: W.land(x, z), z, r: 16 + rnd() * 16, kind: GULL, home: 'air', at: Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => [x, z]) });
  }
  return out;
}

/** A flock on the pavement, or in the gutter beside it, where cars come by. */
function ground(W: World, spot: () => [number, number], rnd: () => number, kind: number, size: number): Flock | undefined {
  for (let k = 0; k < 6; k++) {
    /* in an order of their own: that of the list depends on which tile was loaded first */
    const l = [...(W.streets.near(...spot()) ?? [])].sort((p, q) => p.a.x - q.a.x || p.a.z - q.a.z || p.b.x - q.b.x || p.b.z - q.b.z);
    if (!l.length) continue;
    const e = l[Math.floor(rnd() * l.length)],
      t = rnd();
    let x = e.a.x + (e.b.x - e.a.x) * t,
      z = e.a.z + (e.b.z - e.a.z) * t;
    if (rnd() < 0.55)
      for (let q = 0; q < 14; q++) {
        const a = rnd() * 2 * Math.PI,
          r = 2 + rnd() * 8,
          [u, v] = [x + Math.sin(a) * r, z + Math.cos(a) * r],
          road = W.field(0, u, v);
        if (road < 0.3 || road > 2.4 || !clear(W, x, z, u, v)) continue;
        [x, z] = [u, v];
        break;
      }
    if (!W.here(x, z) || W.field(2, x, z) > -1) continue;
    const f = scatter(W, { x, y: W.groundH(x, z), z, r: 0.9 + 0.5 * Math.sqrt(size), kind, home: 'ground', at: [] }, size, rnd);
    if (f.at.length) return f;
  }
}

/** Finds a place for each bird: apart from the others, and with nothing between it and the middle of the flock. */
function scatter(W: World, f: Flock, n: number, rnd: () => number) {
  for (let k = 0; k < n * 5 && f.at.length < n; k++) {
    const a = rnd() * 2 * Math.PI,
      r = Math.sqrt(rnd()) * f.r,
      x = f.x + Math.sin(a) * r,
      z = f.z + Math.cos(a) * r,
      apart = f.kind === GULL ? 0.6 : 0.3;
    if (f.at.some(p => Math.hypot(p[0] - x, p[1] - z) < apart)) continue;
    if (f.home === 'ground' && !stands(W, f, x, z)) continue;
    f.at.push([x, z]);
  }
  return f;
}
/** whether a bird of this flock can stand there */
export const stands = (W: World, f: Flock, x: number, z: number) => W.here(x, z) && W.field(2, x, z) < -0.5 && clear(W, f.x, f.z, x, z);
