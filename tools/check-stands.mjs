// Checks data/airport-stands.json: no aircraft, bridge or vehicle stands in another, in a building or on a taxiway. usage: node tools/check-stands.mjs
//     [--list]
import { readFileSync } from 'node:fs';
import { bridges, frame, things } from './aircraft/stands.mjs';
import { mergeOsm, readOsm } from './osm.mjs';
import { groundT } from './terrain.mjs';
import { solids } from './streets/apron-things.mjs';

const osm = JSON.parse(readFileSync(new URL('../data/osm.json', import.meta.url))),
  { Wy, areas, pts } = readOsm(mergeOsm(osm.elements ?? osm));
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cut = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
const inside = (P, [x, z]) =>
  P.reduce((on, a, i) => {
    const b = P[(i + 1) % P.length];
    return a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !on : on;
  }, false);
const meet = (P, Q) => P.some((a, i) => Q.some((c, j) => cut(a, P[(i + 1) % P.length], c, Q[(j + 1) % Q.length]))) || inside(P, Q[0]) || inside(Q, P[0]);
const far = (p, a, b) => {
  const d = [b[0] - a[0], b[1] - a[1]],
    t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
  return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t);
};

const said = [],
  all = things(),
  craft = all.filter(t => t.craft),
  outline = ({ craft: A, S }) => {
    const F = frame(A);
    if (S.solid.box)
      return [
        [
          [S.L / 2 - 5, -2],
          [S.L / 2 - 5, 2],
          [S.L, 1],
          [S.L, -1],
        ].map(p => F.at(...p)),
      ];
    const w = S.solid.fus[1],
      wing = S.wings[0].sections,
      [r, t] = [wing[0], wing.at(-1)],
      tail = S.tailplane.sections.at(-1);
    return [
      [
        [0, 0],
        [3, w],
        [S.L * 0.7, w],
        [S.L, 0],
        [S.L * 0.7, -w],
        [3, -w],
      ],
      [
        [r[2], 0],
        [t[2], t[0]],
        [t[2] + t[3], t[0]],
        [r[2] + r[3], 0],
        [t[2] + t[3], -t[0]],
        [t[2], -t[0]],
      ],
      [
        [tail[2] - 2, 0],
        [tail[2], tail[0]],
        [S.L, tail[0]],
        [S.L, -tail[0]],
        [tail[2], -tail[0]],
      ],
    ].map(P => P.map(p => F.at(...p)));
  };
const boxes = [
  ...craft.map(t => ({ name: `${t.kind} at ${t.by}`, by: t.by, parts: outline(t), low: solids(t.S).walls.map(w => w.map(p => frame(t.craft).at(...p))) })),
  ...all.filter(t => t.foot).map(t => ({ name: `${t.kind} at ${t.by}`, by: t.by, small: true, parts: [t.foot] })),
];
for (const b of bridges()) {
  const strip = (p, q, w) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = [((q[1] - p[1]) / L) * w, ((p[0] - q[0]) / L) * w];
    return [
      [p[0] + n[0], p[1] + n[1]],
      [q[0] + n[0], q[1] + n[1]],
      [q[0] - n[0], q[1] - n[1]],
      [p[0] - n[0], p[1] - n[1]],
    ];
  };
  boxes.push({ name: 'bridge ' + b.id, by: b.stand, bridge: true, parts: [strip(b.root, b.turn, 1.4), ...(b.cab ? [strip(b.turn, b.cab, 1.6)] : [])] });
}
boxes.forEach((a, i) => {
  for (const b of boxes.slice(i + 1)) {
    // what serves an aircraft may stand under its wing, but not in its engines
    const own = a.by && a.by === b.by && !(a.small && b.small),
      P = own && !a.bridge && a.low ? a.low : a.parts,
      Q = own && !b.bridge && b.low ? b.low : b.parts;
    if (P.some(p => Q.some(q => meet(p, q)))) said.push(`${a.name} meets ${b.name}`);
  }
});
const houses = areas.filter(a => a.tags.building && a.tags.building !== 'no'),
  ways = [...Wy.values()].filter(w => w.tags.aeroway === 'taxiway' || w.tags.aeroway === 'runway').map(pts);
for (const b of boxes) {
  // the outline of the terminal has the bridges in it
  for (const h of houses) if (!b.bridge && b.parts.some(p => meet(p, h.rings[0]))) said.push(`${b.name} stands in building ${h.key}`);
  const near = Math.min(...ways.flatMap(l => l.slice(1).flatMap((q, i) => b.parts.flat().map(p => far(p, l[i], q)))));
  const lead = b.bridge || b.small ? 6 : /^heli/.test(b.name) ? 8 : 16; // a helicopter hovers to its pad
  if (near < lead) said.push(`${b.name} is ${near.toFixed(1)} m from the middle of a taxiway`);
}
// the heights still have mounds and old bodies of aircraft in them: nothing may stand on one
const homeOf = Object.fromEntries(craft.map(t => [t.by, t.at]));
for (const t of all) {
  const y = groundT(...(homeOf[t.by] ?? t.at));
  const feet = t.craft ? (t.S.gear ?? []).flatMap(g => [1, -1].map(k => frame(t.craft).at(g.s, (g.x ?? 0) * k))) : [t.at];
  const off = Math.max(...feet.map(p => Math.abs(groundT(...p) - y)), 0);
  if (off > 0.4) said.push(`${t.kind} at ${t.by} stands ${off.toFixed(2)} m off the ground of its place`);
}
if (process.argv.includes('--list'))
  for (const t of craft) console.log(t.by, t.kind, t.at.map(v => v.toFixed(1)).join(' '), ((t.yaw * 180) / Math.PI).toFixed(0));
for (const s of said) console.log(s);
console.log(
  craft.length,
  'aircraft,',
  all.length - craft.length,
  'other things,',
  bridges().length,
  'bridges:',
  said.length ? `${said.length} faults` : 'nothing in the way',
);
process.exitCode = said.length ? 1 : 0;
