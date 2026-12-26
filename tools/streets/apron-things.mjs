// Parked aircraft, their bridges and the vehicles round them on the aprons of the airport. What stands where: data/airport-stands.json and
// tools/aircraft/stands.mjs;
// the models: tools/aircraft/index.mjs. Walls have no height in the game: under a wing there is none, so a car can drive there; what hangs lower than a
// car is one.
import { distant } from '../aircraft/index.mjs';
import { join } from '../aircraft/kit.mjs';
import { bridges, frame, things } from '../aircraft/stands.mjs';

const METAL = 1;
/** lower than this a car does not fit under a fuselage */
const LOW = 1.5;
let all;

/** Walls of one aircraft: lists of corners [s, u] behind its nose and to its left, and posts [s, u, radius]. */
export function solids(S) {
  const walls = [],
    posts = [],
    ring = (s0, s1, u, w) => walls.push([[s0, u - w], [s0, u + w], [s1, u + w], [s1, u - w]]);
  if (S.solid.box) {
    const [w, f, b] = S.solid.box;
    ring(S.L / 2 - f, S.L / 2 - b, 0, w + 0.35);
    return { walls, posts };
  }
  for (const g of S.gear) for (const k of g.x ? [1, -1] : [0]) posts.push([g.s, g.x ? g.x * k : 0, g.gap / 2 + g.w / 2 + (g.bogie ?? 0) / 3]);
  for (const E of S.engines ?? []) if (E.y - E.R < LOW) for (const k of [1, -1]) ring(E.s, E.s + E.len, E.x * k, E.R * 0.92);
  for (const E of S.props ?? []) for (const k of [1, -1]) ring(E.s - 0.5, E.s + 0.3, E.x * k, E.R * 0.75);
  const [s0, w, s1] = S.solid.fus;
  if (S.belly < LOW) {
    // only where the belly is low: the tail rises
    const end = S.low.findLast(([s, y]) => s < s1 && y + S.belly < LOW + 0.1)[0],
      h = w * 0.8;
    walls.push([[s0 + 0.5, -h * 0.5], [s0 + 0.5, h * 0.5], [s0 + 3.5, h], [end, h], [end, -h], [s0 + 3.5, -h]]);
  }
  return { walls, posts };
}

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function apronThings(tile) {
  const { own, groundH, put, farMesh, segs, circles, kind, addSeg } = tile;
  all ??= { things: things(), bridges: bridges() };
  const wall = pts =>
    pts.forEach((p, i) => {
      addSeg(p, pts[(i + 1) % pts.length]);
      kind(segs, METAL);
    });
  const post = ([x, z], r) => {
    circles.push(x, z, r);
    kind(circles, METAL);
  };
  for (const t of all.things) {
    if (!own(t.at)) continue;
    const y = groundH(...t.at);
    if (t.craft) {
      const F = frame(t.craft),
        { S } = t,
        // it stands on its wheels: the height is that of the ground under them
        feet = (S.gear ?? []).flatMap(g => (g.x ? [F.at(g.s, g.x), F.at(g.s, -g.x)] : [F.at(g.s, 0)])),
        h = feet.length ? Math.max(...feet.map(p => groundH(...p))) : y;
      put('ac_' + t.kind, t.at[0], h, t.at[1], t.yaw);
      if (S.fin) join(farMesh, distant(t.kind), [t.at[0], h, t.at[1]], t.yaw);
      const { walls, posts } = solids(S);
      for (const w of walls) wall(w.map(p => F.at(...p)));
      for (const [s, u, r] of posts) post(F.at(s, u), r);
      continue;
    }
    put('ac_' + t.kind, t.at[0], y, t.at[1], t.yaw, [1, t.k, 1]);
    if (t.foot) wall(t.foot);
  }
  for (const b of all.bridges) {
    if (!own(b.turn)) continue;
    put('ac_bridge_' + b.id, b.turn[0], groundH(...b.turn), b.turn[1], 0);
    post(b.turn, 1);
    const r = Math.hypot(b.turn[0] - b.root[0], b.turn[1] - b.root[1]),
      e = [(b.turn[1] - b.root[1]) / r, (b.root[0] - b.turn[0]) / r].map(v => v * Math.sign(b.turn[1] - b.root[1]) * b.stairs),
      foot = (t, u) => [b.turn[0] + e[0] * t - e[1] * u, b.turn[1] + e[1] * t + e[0] * u];
    wall([foot(5.2, -1.2), foot(5.2, 1.2), foot(9, 1.2), foot(9, -1.2)]);
    if (!b.cab) continue;
    // the wheels under the widest part of the tunnel, 1.5 m to each side
    const d = [b.cab[0] - b.turn[0], b.cab[1] - b.turn[1]],
      L = Math.hypot(...d),
      f = d.map(v => v / L),
      at = (t, u) => [b.turn[0] + f[0] * t + f[1] * u, b.turn[1] + f[1] * t - f[0] * u],
      t = 1.75 + (L - 3.3) * 0.79;
    wall([at(t - 0.5, -2), at(t - 0.5, 2), at(t + 0.5, 2), at(t + 0.5, -2)]);
  }
}
