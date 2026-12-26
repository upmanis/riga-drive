// Roofs in their measured shape: triangles from the city's 3D model (tools/fetch-roofs.mjs, data/roofs), instead of one of the shapes in roof.mjs.
// planes: { v: corners [x, height above the roof edge, z], t: triangles }. They are the part of a closed body above the roof edge, so
// a flat lid at the edge closes the house wherever the body stands back from the walls.
import { M, inPoly, norm } from './geom.mjs';
const { abs, hypot, max, min } = Math;

/** The point of side i of a ring that is nearest to x, z. */
function onSide(r, i, x, z) {
  const a = r[i];
  const b = r[(i + 1) % r.length];
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1;
  const t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l));
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}
const fromSide = (r, i, x, z) => hypot(x - onSide(r, i, x, z)[0], z - onSide(r, i, x, z)[1]);

/** What stands out over the walls (the map draws many fronts as one straight line) goes back to them, or it would hang in the air. */
function pullIn(r, [x, y, z]) {
  if (inPoly(r, x, z)) return [x, y, z];
  const near = r.map((_, i) => onSide(r, i, x, z)).sort((p, q) => hypot(p[0] - x, p[1] - z) - hypot(q[0] - x, q[1] - z))[0];
  return [near[0], y, near[1]];
}

/** Flat pieces of the roof that lie side by side at one height, as [middle x, z, height, size]. */
function levels(flats) {
  const out = [];
  for (const [x, z, y, size] of flats) {
    const o = out.find(o => abs(o[2] - y) < 0.1 && hypot(o[0] - x, o[1] - z) < 1.5);
    if (!o) {
      out.push([x, z, y, size]);
      continue;
    }
    const all = o[3] + size;
    o[0] = (o[0] * o[3] + x * size) / all;
    o[1] = (o[1] * o[3] + z * size) / all;
    o[3] = all;
  }
  return out;
}

/** Whether a point lies in a flat triangle, or less than 5 cm outside. */
function covers(t, u, y) {
  const turn = Math.sign((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]));
  return t.every(([au, ay], i) => {
    const [bu, by] = t[(i + 1) % 3];
    return turn * ((bu - au) * (y - ay) - (by - ay) * (u - au)) >= -0.05 * hypot(bu - au, by - ay);
  });
}

/** The upright triangles of one plane, as separate faces with their size. full: how much of its rectangle a face fills. */
function split(list) {
  const { N } = list[0];
  const l = hypot(N[0], N[2]);
  const n = [N[0] / l, N[2] / l];
  const along = p => p[0] * n[1] - p[2] * n[0];
  const parts = [];
  for (const { p } of list) {
    const u = p.map(along);
    const y = p.map(q => q[1]);
    const size = abs((u[1] - u[0]) * (y[2] - y[0]) - (u[2] - u[0]) * (y[1] - y[0])) / 2;
    const tris = [u.map((v, i) => [v, y[i]])];
    parts.push({ u0: min(...u), u1: max(...u), y0: min(...y), y1: max(...y), size, d: p[0][0] * n[0] + p[0][2] * n[1], tris });
  }
  parts.sort((a, b) => a.u0 - b.u0);
  const out = [];
  for (const q of parts) {
    const o = out.at(-1);
    if (o && q.u0 < o.u1 + 0.05) {
      Object.assign(o, { u1: max(o.u1, q.u1), y0: min(o.y0, q.y0), y1: max(o.y1, q.y1), size: o.size + q.size, tris: [...o.tris, ...q.tris] });
    } else out.push({ ...q });
  }
  return out.map(o => {
    const u = (o.u0 + o.u1) / 2;
    const w = o.u1 - o.u0;
    const h = o.y1 - o.y0;
    // how much of a window has wall behind it, 0 to 1: its middle and its height are measured from the middle of the lower edge
    const grid = [0.1, 0.3, 0.5, 0.7, 0.9];
    const hit = (x, y) => o.tris.some(t => covers(t, x, y));
    const behind = (c, v, width, height) =>
      grid.flatMap(a => grid.filter(b => hit(u + c + (a - 0.5) * width, o.y0 + v + b * height))).length / 25;
    return { x: u * n[1] + o.d * n[0], y: o.y0, z: -u * n[0] + o.d * n[1], n, w, h, full: o.size / (w * h || 1), behind };
  });
}

/**
 * Builds the roof. lid: the outline with its overhang; party: for each side of r whether it stands against a neighbour; wall, fire: surfaces of
 * gables and dormers, and of walls towards neighbours. Returns what the things on the roof need: at(x, z) gives its height; chimneys: how many the
 * shape has already; faces: the fronts of its dormers, { x, y, z: middle of the lower edge, n: direction, w, h }.
 */
export function planeRoof(mesh, { v, t }, { r, lid, holes, eave, party, col, mat, wall, fire }) {
  const base = eave + 0.04;
  mesh.polygon([lid, ...holes], base, col, mat);
  const tops = [];
  const flats = [];
  const fronts = new Map();
  const corners = v.map(p => pullIn(r, [p[0], base + p[1], p[2]]));
  for (const q of t) {
    const [a, b, c] = q.map(i => corners[i]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const size = hypot(...n);
    if (size < 1e-4) continue;
    const N = norm(n);
    if (N[1] < -0.2) continue; // seen only from inside
    const steep = N[1] < 0.2;
    if (!steep) tops.push([a, b, c, (size * N[1]) / 2]);
    let s = { col, mat };
    const x = (a[0] + b[0] + c[0]) / 3;
    const z = (a[2] + b[2] + c[2]) / 3;
    if (N[1] > 0.97) flats.push([x, z, (a[1] + b[1] + c[1]) / 3, size / 2]);
    if (abs(N[1]) < 0.1) {
      const key = [Math.round(Math.atan2(N[0], N[2]) * 10), Math.round((x * N[0] + z * N[2]) * 4)].join();
      if (!fronts.has(key)) fronts.set(key, []);
      fronts.get(key).push({ N, p: [a, b, c] });
    }
    if (steep) {
      s = party.some((p, i) => p && fromSide(r, i, x, z) < 0.6) ? fire : wall;
    }
    // across: level along the surface; up: along its slope, so that tiles and boards lie the right way
    const across = abs(N[1]) > 0.999 ? [1, 0, 0] : norm([N[2], 0, -N[0]]);
    const up = [N[1] * across[2] - N[2] * across[1], N[2] * across[0] - N[0] * across[2], N[0] * across[1] - N[1] * across[0]];
    const k = s.k || 1;
    const dot = (p, d) => (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) * k;
    const at = [a, b, c].map(p => mesh.vert(p, N, [dot(p, across), dot(p, up)], s.col, s.mat === M.METAL ? M.PLASTER : s.mat, s.e));
    mesh.tri(...at);
  }
  const at = (x, z) => {
    let y = base;
    for (const [a, b, c] of tops) {
      const ar = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
      if (abs(ar) < 1e-6) continue;
      const f = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / ar;
      const g = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / ar;
      if (f >= 0 && g >= 0 && f + g <= 1) y = max(y, a[1] + f * (b[1] - a[1]) + g * (c[1] - a[1]));
    }
    return y;
  };
  // the usual height of the ridge, without turrets: four fifths of the roof stay below it
  const byHeight = tops.map(([a, b, c, size]) => [max(a[1], b[1], c[1]) - base, size]).sort((p, q) => p[0] - q[0]);
  let left = byHeight.reduce((sum, p) => sum + p[1], 0) * 0.8;
  const h = max(0.5, byHeight.find(p => (left -= p[1]) <= 0)?.[0] ?? 0);
  /** whether a dormer fits between the points p (front) and q (behind it): the roof rises evenly there */
  const slope = (p, q) => {
    const y = at(p[0], p[2]);
    const mid = at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2) - y;
    const far = at(q[0], q[2]) - y;
    return y < base + 1.6 && far > 0.5 && abs(mid - far / 2) < 0.35;
  };
  // a chimney: a small flat top, well above the roof on at least two sides
  const chimneys = levels(flats).filter(([x, z, y, size]) => {
    if (size < 0.15 || size > 5) return false;
    return [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].filter(([i, j]) => at(x + i, z + j) < y - 0.6).length > 1;
  }).length;
  const faces = [...fronts.values()].flatMap(list => split(list)).filter(f => {
    if (party.some((p, i) => p && fromSide(r, i, f.x, f.z) < 0.6)) return false;
    const behind = at(f.x - f.n[0] * 1.6, f.z - f.n[1] * 1.6);
    return f.w > 1 && f.h > 1.1 && f.h < 3.6 && f.full > 0.6 && behind > f.y + f.h - 0.6; // behind a chimney the roof is low again
  });
  return { at, slope, chimneys, faces, h, d: 4, top: base + h };
}
