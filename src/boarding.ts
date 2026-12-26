// Getting into a car and out of it by the door next to one's seat: the near foot stays on the road while the other goes in, the head ducks under
// the roof, and the second foot follows; and the same way out. Poses are seen from the car in metres, for its left side; mirror() gives the other.
import { grip, rim, seatedIn } from './atwheel';
import type { Person } from './crowd';
import { FLAT, curve, mirror, type Row } from './cycle/rider';
import { clamp, type V3 } from './math';
import type { Door } from './traffic';
import type { Profile } from './vehicles';

export interface Doorway {
  P: Profile;
  D: Door;
  /** half the width of the car */ hw: number;
}
const soft = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
/** The handle inside the door, which is open by `a`: from the car, on its left */
export function pull({ D }: Doorway, a: number): V3 {
  const r = D.length * 0.62;
  return [D.hinge[0] + Math.sin(a) * r - 0.07 * Math.cos(a), D.handle - 0.06, D.hinge[1] - Math.cos(a) * r - 0.07 * Math.sin(a)];
}
/** doors this far inside the wheel arches have their handle beside the shoulder, where the arm finds no room: the hand lets go soon, m */ const SLIM = 0.15;
/** a floor this high is a step up: the second foot leaves the road sooner and comes down later, m */ const STEP = 0.65;
/** After the time: hips; trunk; left foot; right foot; head, elbows, knees; which way they face; hands, seen from the hips. */
type Key = [number, V3, V3, number[], number[], number[], number, number[]];
/** a foot stands there from one time to another: a curve would let it slip a little */
function stand(v: Row, o: number, at: number[], t: number, from: number, to: number) {
  if (t >= from && t <= to) for (let i = 0; i < 4; i++) v[o + i] = at[i];
  v[o + 1] = Math.max(v[o + 1], FLAT);
}
const table = (first: Row | null, keys: Key[], last: Row) =>
  curve([
    ...(first ? [[0, ...first]] : []),
    ...keys.map(([t, hips, trunk, left, right, rest, face, hands]) => {
      const at = hands.map((v, i) => v + hips[i % 3]);
      return [t, ...hips, ...trunk, ...left, ...right, ...at, ...rest, face];
    }),
    [1, ...last],
  ]);

/** Getting in from where they stand now, a pose like that of rowOf() in cycle/rider.ts. The door is open by `open`. */
export function boarding(p: Person, w: Doorway, from: Row, open: number): (t: number) => Row {
  const sits = seatedIn(p, w.P, 1);
  const [sx, high, sz] = sits;
  const floor = sits[7];
  const near = from.slice(6, 10);
  const inside = sits.slice(10, 14);
  const step = floor > STEP;
  const rises = step ? [w.hw + 0.12, floor - 0.2, sz + 0.2, -0.3] : near;
  const keys: Key[] = [
    [
      0.3,
      [w.hw + 0.16, 0.86, sz + 0.02],
      [0.34, 0, 0],
      near,
      step ? [w.hw - 0.05, 0.55, sz + 0.3, 0.1] : [w.hw - 0.22, floor + 0.17, sz + 0.36, 0.1],
      [0.4, 0.4, 0, 0.1],
      -0.95,
      [0.2, 0.1, 0.3, -0.2, 0.2, 0.25],
    ],
    [
      0.56,
      [sx + (step ? 0.27 : 0.31), step ? high + 0.12 : Math.min(high + 0.12, 0.72), sz - 0.03],
      [0.46, 0.14, 0],
      rises,
      inside,
      [0.1, 0.45, 0.25, 0],
      -0.4,
      [0.2, 0.2, 0.3, -0.2, 0.3, 0.3],
    ],
    [
      0.8,
      [sx + 0.03, high + 0.02, sz + 0.02],
      [-0.06, 0.04, 0],
      [w.hw - 0.08, floor + 0.16, sz + 0.5, 0.05],
      inside,
      [0.3, 0.5, 0.15, 0],
      -0.1,
      [0.2, 0.3, 0.3, -0.2, 0.4, 0.3],
    ],
  ];
  const move = table(from, keys, sits);
  const slim = w.hw - w.D.hinge[0] > SLIM;
  const right = rim(w.P.id, Math.PI - 0.25);
  const door = pull(w, open);
  return t => {
    const v = move(t);
    stand(v, 6, near, t, 0, step ? 0.3 : 0.56);
    v[11] = Math.max(v[11], FLAT);
    // one hand on the door as long as that is within reach, the other takes the wheel and pulls
    grip(v, p, 1, door, slim ? soft(t / 0.12) * (1 - soft((t - 0.1) / 0.25)) : soft(t / 0.3) * (1 - soft((t - 0.5) / 0.25)));
    grip(v, p, -1, right, soft((t - 0.12) / 0.3));
    return v;
  };
}
/** Getting out, to stand beside the car with the back to it. `wheel`: whether they sat at the wheel; without, they sat beside the driver.
    `holds`: the hand is on the door already. */
export function alighting(p: Person, w: Doorway, open: number, wheel: boolean, holds = false): (t: number) => Row {
  const sits = wheel ? seatedIn(p, w.P, 1) : mirror(seatedIn(p, w.P, -1));
  const [sx, high, sz] = sits;
  const floor = sits[7];
  const z = w.P.door[1] + 0.1;
  const x = w.hw + 0.45;
  const near = [w.hw + 0.27, FLAT, z + 0.02, 0];
  const k = p.scale;
  const inside = [sx + 0.12, floor, sz + 0.5, 0];
  const stands: Row = [x, 0.915 * k, z, 0.03, 0, 0, x - 0.02, FLAT, z - 0.09, 0, x + 0.02, FLAT, z + 0.1, 0];
  stands.push(x, 0.86 * k, z - 0.25, x, 0.86 * k, z + 0.25, 0, 0.4, 0, 0, Math.PI / 2);
  const step = floor > STEP;
  const falls = step ? [w.hw + 0.16, floor - 0.25, z + 0.06, 0] : near;
  const keys: Key[] = [
    [
      0.24,
      [sx + 0.05, high + 0.01, sz + 0.02],
      [0.05, 0, 0],
      [w.hw - 0.04, floor + 0.15, sz + 0.5, 0],
      sits.slice(10, 14),
      [0.1, 0.5, 0.2, 0],
      0.4,
      [0.3, 0.3, 0.3, 0, 0.4, 0.4],
    ],
    [0.46, [sx + 0.2, high + 0.06, sz + 0.04], [0.6, -0.05, 0], falls, inside, [0.1, 0.5, 0.1, 0.05], 0.9, [0.4, 0.3, 0.1, 0, 0.1, 0.3]],
    [
      0.72,
      [w.hw + 0.02, 0.76 * k, z - 0.02],
      [0.62, 0, 0],
      near,
      [w.hw - (step ? 0 : 0.1), step ? 0.5 : floor + 0.13, sz + 0.34, -0.3],
      [-0.3, 0.45, 0, 0.1],
      1.3,
      [0.26, 0.12, -0.24, 0.14, 0.06, 0.3],
    ],
    [0.88, [w.hw + 0.32, 0.87 * k, z], [0.24, 0, 0], near, [w.hw + 0.24, FLAT + 0.1, z + 0.14, -0.35], [-0.1, 0.4, 0, 0], 1.5, [0.12, 0, -0.26, 0.02, 0, 0.27]],
  ];
  // the left foot takes the last step when they already stand
  const move = table(sits, keys, stands);
  const door = pull(w, open);
  const seat: V3 = [sx - 0.12, high - 0.02, sz - 0.02];
  return t => {
    const v = move(t);
    stand(v, 6, near, t, step ? 0.72 : 0.46, 0.88);
    v[11] = Math.max(v[11], FLAT);
    grip(v, p, 1, door, (holds ? 1 : soft((t - 0.1) / 0.25)) * (1 - soft((t - 0.66) / 0.24)));
    grip(v, p, -1, seat, soft((t - 0.08) / 0.2) * (1 - soft((t - 0.5) / 0.22)));
    return v;
  };
}
/** At the wheel with the left hand on the door, and the trunk leaning towards it, both as far as these say. */
export function reaching(p: Person, w: Doorway, open: number, hand: number, leans: number): Row {
  const e = soft(leans) * Math.min(1, open);
  const v = seatedIn(p, w.P, 1, 0, [0.12 * e, -0.3 * e, 0.1 * e]);
  grip(v, p, 1, pull(w, open), soft(hand));
  return v;
}
