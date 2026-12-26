// What stands where on the aprons, from data/airport-stands.json: the aircraft and bridges of that list, and round every aircraft the vehicles that its
// `work` calls for.
import { readFileSync } from 'node:fs';
import { FOOT } from './ground.mjs';
import { SPECS } from './specs.mjs';

export const DATA = JSON.parse(readFileSync(new URL('../../data/airport-stands.json', import.meta.url)));
const RAD = Math.PI / 180;

/** Places round an aircraft: s metres behind its nose, u metres to its left. */
export function frame(A) {
  const y = A.yaw * RAD,
    f = [Math.sin(y), Math.cos(y)],
    l = [Math.cos(y), -Math.sin(y)];
  return { yaw: y, at: (s, u) => [A.at[0] - f[0] * s + l[0] * u, A.at[1] - f[1] * s + l[1] * u], f, l };
}
const sill = d => d.y - d.h / 2;

/** The vehicles and small things at one aircraft: { kind, at, yaw, k: how high compared to the model }. */
function serve(A) {
  const S = SPECS[A.type],
    F = frame(A),
    out = [],
    side = (S.solid.fus?.[1] ?? 1.3) + 0.05,
    put = (kind, s, u, turn = 0, k = 1) => out.push({ kind, at: F.at(s, u), yaw: F.yaw + turn * RAD, k, by: A.stand }),
    [d0, d1] = S.doors ?? [],
    nose = S.gear?.find(g => !g.x),
    main = S.gear?.find(g => g.x),
    E = S.engines?.[0];
  if (nose) put('chock', nose.s, 0, 0, 0.7);
  if (main) for (const k of [1, -1]) put('chock', main.s, main.x * k);
  if (A.work === 'museum') return out;
  put('cone', -1.2, 0);
  for (const k of [1, -1]) {
    const W = S.wings[0].sections.at(-1);
    put('cone', W[2] - 0.6, (S.span / 2 + 0.5) * k);
    if (E && E.x > 3) put('cone', E.s - 1.3, (E.x + 0.4) * k);
  }
  put('cone', S.L + 1, 0);
  if (A.work !== 'bridge' && A.work !== 'steps') return out;
  put('gpu', 0.4, -4.2, 180);
  put('catering', d0.s, -(side + 0.7 + FOOT.catering[1]), 90);
  const hold = S.doors.filter(d => d.side === -1).at(-1);
  put('loader', hold.s, -(side - 0.12 + FOOT.loader[1]), 90, (S.belly + sill(hold) + 0.06) / 2.45);
  put('tractor', hold.s + 1, -13.4);
  for (let i = 0; i < 3; i++) put(i === 1 ? 'cart0' : 'cart', hold.s + 4.5 + i * 3.75, -13.4);
  if (A.tank) put('tanker', 10.2, -13.6);
  if (A.work === 'bridge') return put('tug', -4.6, 0, 180), out;
  // stairs at both doors, and a bus for the passengers
  for (const d of [d0, d1]) {
    const w = d === d0 ? side : (S.half.findLast(p => p[0] <= d.s)?.[1] ?? side) - 0.12;
    put('stairs', d.s, w + 3.03, -90, (S.belly + sill(d)) / 2.72);
  }
  put('bus', 3.5, 14.5, A.busBack ? 180 : 0);
  return out;
}

/** The bridges with their cabs at the doors of the aircraft, or at rest. */
export const bridges = () => DATA.bridges.map(b => {
  const A = DATA.aircraft.find(a => a.stand === b.stand),
    rest = { ...b, floor: 4.3, sill: 3.3, turn: b.turn };
  if (!b.cab) return rest;
  if (!A) {
    const d = [b.cab[0] - b.turn[0], b.cab[1] - b.turn[1]],
      L = Math.hypot(...d);
    return { ...rest, face: d.map(v => v / L) };
  }
  const S = SPECS[A.type],
    F = frame(A),
    d = S.doors[0],
    reach = 2.35;
  return { ...rest, cab: F.at(d.s, S.solid.fus[1] + reach + 0.04), sill: S.belly + sill(d) - 0.02, face: F.l.map(v => -v), reach };
});

/** Everything, with `foot`: the corners of its outline on the ground plan. */
export function things() {
  const list = [];
  for (const A of DATA.aircraft) {
    const S = SPECS[A.type],
      F = frame(A);
    list.push({ kind: A.type, at: F.at(S.L / 2, 0), yaw: F.yaw, k: 1, by: A.stand, craft: A, S });
    list.push(...serve(A));
  }
  for (const v of DATA.vehicles) list.push({ kind: v.kind, at: v.at, yaw: v.yaw * RAD, k: 1, by: 'list' });
  for (const t of list) {
    const c = Math.cos(t.yaw),
      s = Math.sin(t.yaw),
      put = ([x, z]) => [t.at[0] + x * c + z * s, t.at[1] + z * c - x * s];
    t.put = put;
    if (FOOT[t.kind]) {
      const [w, f, b] = FOOT[t.kind];
      t.foot = [[w, f], [-w, f], [-w, b], [w, b]].map(put);
    }
  }
  return list;
}
