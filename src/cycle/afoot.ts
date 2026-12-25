// A courier who has lost his bicycle: from here on he is somebody of the crowd, who falls, gets up and runs, but is still drawn from his own pieces.
import { ANL, ANR, ELL, ELR, HAL, HAR, HEAD, HIL, HIR, JOINTS, KNL, KNR, mend, SHL, SHR } from '../body';
import type { Crowd, Person } from '../crowd';
import { cross, norm, type M4, type V3 } from '../math';
import { PIECES, type Traffic, type TrafficView, type Vehicle } from '../traffic';
import type { Bikes, Free } from './bikes';
import { lying } from './box';

type V = V3;
const col = (m: M4, k: number): V => [m[k * 4], m[k * 4 + 1], m[k * 4 + 2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const along = (a: V, n: V, l: number): V => [a[0] + n[0] * l, a[1] + n[1] * l, a[2] + n[2] * l];
const matrix = (o: V, x: V, y: V): M4 => new Float32Array([...x, 0, ...y, 0, ...cross(x, y), 0, ...o, 1]);

/** where his bicycle is, and its axes */
export function uprightOf(T: Traffic, c: Vehicle): { o: V; R: number[] } {
  const m = T.sitting(c)[0];
  return { o: col(m, 3), R: [...col(m, 0), ...col(m, 1), ...col(m, 2)] };
}
/** Takes his bicycle from under him; he falls off with this speed, or stays down if he lies already. The traffic gets another courier once he is gone. */
export function unseat(X: { crowd: Crowd; traffic: Traffic; bikes: Bikes }, c: Vehicle, vx: number, vz: number): Free | null {
  const { crowd, traffic, bikes } = X;
  const M = traffic.sitting(c);
  const S = c.spec.cycle!;
  const at = uprightOf(traffic, c);
  const b = bikes.adopt('bikeCourier', c.paint, at);
  if (!b) return null;
  b.cycle.crank = c.crank;
  b.cycle.steer = c.steer;
  b.cycle.front = b.cycle.back = c.spin;
  traffic.unseat(c);

  const p = crowd.driver();
  crowd.appear(p, c.x, c.z, c.yaw, c.y);
  p.variant = 0;
  p.scale = 1;
  p.guise = c;
  const J = p.J;
  const put = (j: number, v: V) => J.set(v, j * 3);
  const end = (k: number, l: number) => along(col(M[k], 3), col(M[k], 1), -l);
  [HIL, HIR].forEach((j, k) => put(j, col(M[7 + k], 3)));
  [KNL, KNR].forEach((j, k) => put(j, col(M[9 + k], 3)));
  [ANL, ANR].forEach((j, k) => put(j, end(9 + k, S.shin)));
  [SHL, SHR].forEach((j, k) => put(j, col(M[13 + k], 3)));
  [ELL, ELR].forEach((j, k) => put(j, col(M[15 + k], 3)));
  [HAL, HAR].forEach((j, k) => put(j, end(15 + k, S.arm.fore)));
  const neck = mid(col(M[13], 3), col(M[14], 3));
  put(HEAD, along(along(neck, col(M[0], 1), 0.2), col(M[0], 2), 0.06));
  for (let j = ANR + 1; j < JOINTS; j++) put(j, col(M[14], 3));
  for (const k of [0, 1]) p.foot.set(col(M[11 + k], 2), k * 3);
  mend(J, p.variant, p.scale);
  p.fresh = false;
  crowd.release(p, vx, vz);
  p.leaving = false;
  if (c.tip > 0.5 || c.dead) p.O.set(J); // he lies there already
  p.dead = c.dead;
  p.hurt = c.hurt;
  p.pool = c.pool;
  if (c.dead) p.soft = false;
  return b;
}

type Shape = NonNullable<Vehicle['spec']['cycle']>;
const pin = (from: V, y: number, z: number, u: V, f: V): V => along(along(from, u, -y), f, -z);
/** How the trunk lies between the joints. */
function trunkOf(J: Float32Array, S: Shape) {
  const at = (j: number): V => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]];
  const hips = mid(at(HIL), at(HIR));
  const neck = mid(at(SHL), at(SHR));
  // the pieces are modelled as he rides, with the trunk forwards: turned until hips and shoulders fit
  const trunk = norm(sub(neck, hips));
  const wide = norm(sub(at(SHL), at(SHR)));
  const back = norm(cross(wide, trunk));
  const left = norm(cross(trunk, back));
  const ride = norm([0, S.arm.shoulder[1] - S.hip[1], S.arm.shoulder[2] - S.hip[2]]);
  const up = norm([0, 1, 2].map(i => trunk[i] * ride[1] - back[i] * ride[2]) as V);
  const front = cross(left, up);
  return { neck, back, left, up, body: matrix(pin(hips, S.hip[1], S.hip[2], up, front), left, up) };
}
/** where his trunk is, with what he has on his back */
export const backOf = (J: Float32Array, c: Vehicle): M4 => trunkOf(J, c.spec.cycle!).body;

/** Draws those of them who are about: with the clothes, turban and box they rode with. */
export function show(folk: Person[], out: TrafficView) {
  for (const p of folk) {
    const c = p.guise;
    if (!c || !p.here) continue;
    const J = p.J;
    const at = (j: number): V => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]];
    const S = c.spec.cycle!;
    const { neck, back, left, up, body } = trunkOf(J, S);
    const nod = norm(sub(along(at(HEAD), back, -0.03), neck));
    const hx = norm(cross(nod, norm(cross(left, nod))));
    const hz = cross(hx, nod);
    const head = matrix(pin(neck, S.arm.shoulder[1], S.arm.shoulder[2], nod, hz), hx, nod);
    const bone = (a: number, b: number): M4 => {
      const y = norm(sub(at(a), at(b)));
      return matrix(at(a), norm(cross(y, cross(left, y))), y);
    };
    const shoe = (j: number, k: number): M4 => {
      const f = norm([p.foot[k * 3], p.foot[k * 3 + 1], p.foot[k * 3 + 2]]);
      const x = norm(cross(Math.abs(f[1]) > 0.9 ? up : [0, 1, 0], f));
      const sole = cross(f, x);
      return matrix(along(along(at(j), sole, -S.foot[1]), f, -S.foot[2]), x, sole);
    };
    const add = (id: string, parts: [string, number][], paint: (number[] | null)[], pieces: number[], mats: M4[], [x, y, z]: V = [p.x, p.y, p.z]) => {
      const j = out.ids.length;
      const n = out.mats.length;
      out.ids.push(id);
      out.first.push(n);
      out.parts.push(parts);
      out.paint.push(...paint);
      out.mats.push(...mats);
      out.lamps.push(0);
      out.at.push(x, y, z, p.yaw, 0.2, 0.2, 0.2, 0);
      mats.forEach((_, k) => {
        out.owner.push(j);
        if (c.cuts && pieces[k] >= 0) out.hurt[n + k] = 1 + c.slot * PIECES + pieces[k];
      });
    };
    const own = c.jacket;
    const limbs: [string, number][] = [['trj_', 1], ['tru_', 1], ['trt_', 2], ['trs_', 2], ['trf_', 2], ['tra_', 2], ['tre_', 2]];
    add(c.spec.id, limbs, [own, c.turban, null, null, null, null, null, null, own, own, own, own], [1, 2, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], [
      body,
      head,
      bone(HIL, KNL),
      bone(HIR, KNR),
      bone(KNL, ANL),
      bone(KNR, ANR),
      shoe(ANL, 0),
      shoe(ANR, 1),
      bone(SHL, ELL),
      bone(SHR, ELR),
      bone(ELL, HAL),
      bone(ELR, HAR),
    ]);
    const hand = (a: number, b: number): M4 => {
      const m = bone(a, b);
      m.set(at(b), 12);
      return m;
    };
    // a box that came off has a place of its own: it is still in the picture when he is not
    add('man', [['tr_', 1]], [null], [0], [p.box ? lying(p.box) : body], p.box?.body.p);
    add('man', [['trk_', 1], ['trg_', 2]], [null, null, null], [0, -1, -1], [head, hand(ELL, HAL), hand(ELR, HAR)]);
  }
}
