// A courier who has lost his bicycle: from here on he is like anybody else in the crowd, who falls, gets up and runs. And the box on his back, on the bicycle too.
import { HIL, HIR, SHL, SHR } from '../body';
import type { Person } from '../crowd';
import { cross, norm, type M4, type V3 } from '../math';
import type { TrafficView, Vehicle } from '../traffic';
import type { Free } from './bikes';
import { lying } from './box';
import { cycleOf, seat, type Street } from './couriers';

type V = V3;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const along = (a: V, n: V, l: number): V => [a[0] + n[0] * l, a[1] + n[1] * l, a[2] + n[2] * l];
const matrix = (o: V, x: V, y: V): M4 => new Float32Array([...x, 0, ...y, 0, ...cross(x, y), 0, ...o, 1]);
/** the box is modelled for a slim back: how much further out of this one it hangs, and higher, m */ const OUT = 0;
const UP = 0;

/** Takes his bicycle from under him; he falls off with this speed, or stays down if he lies already. The traffic gets another courier once he is gone. */
export function unseat(X: Street, c: Vehicle, vx: number, vz: number): Free | null {
  const { crowd, traffic, bikes } = X;
  const was = cycleOf(bikes, c);
  if (!was) return null;
  const b = bikes.adopt('bikeCourier', c.paint, { o: [was.x, was.y, was.z], R: was.R });
  if (!b) return null;
  b.cycle.crank = was.crank;
  b.cycle.steer = was.steer;
  b.cycle.front = b.cycle.back = c.spin;
  // as he sits at this moment, and not in the last picture
  const p = seat(X, c)!;
  const { fresh } = p;
  p.fresh = true;
  crowd.posed(p);
  p.fresh = fresh;
  traffic.unseat(c);
  p.aboard = false;
  crowd.release(p, vx, vz);
  p.leaving = false;
  if (c.tip > 0.5 || c.dead) p.O.set(p.J); // he lies there already
  p.dead = c.dead;
  p.pool = c.pool;
  if (c.hurt) crowd.injure(p, c.hurt, Math.sign(c.fell) || 1);
  if (c.dead) p.soft = false;
  return b;
}

/** where his trunk is, with what he has on his back */
export function backOf(J: Float32Array, c: Vehicle): M4 {
  const S = c.spec.cycle!;
  const at = (j: number): V => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]];
  const hips = mid(at(HIL), at(HIR));
  const neck = mid(at(SHL), at(SHR));
  // the box is modelled as he rides, with the trunk forwards: turned until hips and shoulders fit
  const trunk = norm(sub(neck, hips));
  const back = norm(cross(norm(sub(at(SHL), at(SHR))), trunk));
  const left = norm(cross(trunk, back));
  const ride = norm([0, S.arm.shoulder[1] - S.hip[1], S.arm.shoulder[2] - S.hip[2]]);
  const up = norm([0, 1, 2].map(i => trunk[i] * ride[1] - back[i] * ride[2]) as V);
  const o = along(along(hips, trunk, UP), back, -OUT);
  return matrix(along(along(o, up, -S.hip[1]), cross(left, up), -S.hip[2]), left, up);
}

/** Draws the boxes of all who are about. One that came off has a place of its own: it is still in the picture when he is not. */
export function show(folk: Person[], out: TrafficView) {
  for (const p of folk) {
    if (!p.here || !p.guise) continue;
    const [x, y, z] = p.box?.body.p ?? [p.x, p.y, p.z];
    out.owner.push(out.ids.length);
    out.ids.push('man');
    out.first.push(out.mats.length);
    out.parts.push([['tr_', 1]]);
    out.paint.push(null);
    out.mats.push(p.box ? lying(p.box) : backOf(p.J, p.guise));
    out.lamps.push(0);
    out.at.push(x, y, z, p.yaw, 0.2, 0.2, 0.2, 0);
  }
}
