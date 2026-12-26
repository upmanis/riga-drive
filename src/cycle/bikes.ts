// The bicycles the player has had: they stand on their leg, lie in the street, or are being ridden. Those still in the street belong to loose.ts.
import { foot, type Body, type Found, type Pusher } from '../loose';
import { clamp, type V3 } from '../math';
import type { Spec, TrafficView, Vehicle } from '../traffic';
import type { World } from '../world';
import { axes, Cycle, PIECES } from './cycle';

/** the renderer has room for one more, the one being ridden or lifted: see CARS in render/types.ts */ const MOST = 6;
/** how close a car may come before it pushes one over */ const HW = 0.12;
const HL = 0.88;

/** one bicycle of the player */
export class Free {
  /** lying or falling */ body: Body | null = null;
  /** in somebody's hands or ridden: it is moved from outside */ held = false;
  constructor(readonly cycle: Cycle) {}
  /** it stands by itself */
  get stands() {
    return !this.held && !this.body;
  }
}
/** one that could be taken now, wherever it belongs */
export interface Offer {
  /** the player's own from before, or one of the street, or a courier's */ free?: Free;
  street?: Found;
  courier?: Vehicle;
  /** it has to be picked up */ lies: boolean;
  /** metres from the player to it */ far: number;
}

export class Bikes {
  list: Free[] = [];
  constructor(
    readonly W: World,
    private specs: Spec[],
  ) {}
  private spec(id: string) {
    return this.specs.find(s => s.id === id && s.bike);
  }
  make(id: string, paint: number[] | null): Cycle | null {
    const spec = this.spec(id);
    return spec ? new Cycle(spec, paint) : null;
  }
  /** A bicycle of the street or of a courier becomes one of the player's. `at`: its place and axes. */
  adopt(id: string, paint: number[] | null, at: { o: V3; R: number[] }): Free | null {
    const c = this.make(id, paint);
    if (!c) return null;
    [c.x, c.y, c.z] = at.o;
    c.R = [...at.R];
    const b = new Free(c);
    b.held = true;
    this.list.push(b);
    this.thin(b);
    return b;
  }
  /** the next one makes another one go, see thin() */
  get full() {
    return this.list.length > MOST;
  }
  /** Takes one away. */
  remove(b: Free) {
    if (b.body) this.W.loose?.drop(b.body);
    this.list = this.list.filter(o => o !== b);
  }
  /** Beyond MOST, the one furthest from the player goes. */
  private thin(but: Free) {
    while (this.list.length > MOST + 1) {
      const far = (b: Free) => (b === but || b.held ? -1 : Math.hypot(b.cycle.x - but.cycle.x, b.cycle.z - but.cycle.z));
      const go = this.list.reduce((a, b) => (far(b) > far(a) ? b : a));
      this.remove(go);
    }
  }
  /** what lies or stands within reach of a place */
  near(x: number, y: number, z: number, reach: number): Offer[] {
    const out: Offer[] = [];
    const offer = (o: Omit<Offer, 'far'>, p: V3, R: number[]) => {
      const far = distance(p, R, x, z);
      if (far < reach && Math.abs(p[1] - y) < 1.6 && this.W.field(2, p[0], p[2], p[1]) < -0.3) out.push({ ...o, far });
    };
    for (const f of this.W.loose?.bicycles(x, z, reach + 2) ?? []) {
      if (!this.spec(f.kind) || (f.body && moves(f.body))) continue;
      offer({ street: f, lies: !!f.body }, [f.x, f.y, f.z], f.body ? f.body.R : axes(f.yaw));
    }
    for (const b of this.list) {
      if (b.held || (b.body && moves(b.body))) continue;
      const c = b.cycle;
      offer({ free: b, lies: !!b.body }, [c.x, c.y, c.z], c.R);
    }
    return out;
  }
  /** Is it still there to be taken? */
  still(o: Offer) {
    if (o.free) return this.list.includes(o.free) && !o.free.held && !(o.free.body && moves(o.free.body));
    if (o.street) return !!this.W.loose?.has(o.street) && !(o.street.body && moves(o.street.body));
    return true;
  }
  /** where it is and how it lies */
  pose(o: Offer): { o: V3; R: number[] } {
    if (o.free) {
      const c = o.free.cycle;
      return { o: [c.x, c.y, c.z], R: c.R };
    }
    const f = o.street!;
    return f.body ? { o: foot(f.body), R: f.body.R } : { o: [f.x, f.y, f.z], R: axes(f.yaw) };
  }
  /** The player has hold of it. */
  take(o: Offer): Free | null {
    if (o.free) {
      if (o.free.body) this.W.loose?.drop(o.free.body);
      o.free.body = null;
      o.free.held = true;
      return o.free;
    }
    const f = o.street!;
    const at = this.pose(o);
    const b = this.adopt(f.kind, f.paint, at);
    if (b) this.W.loose?.lift(f);
    return b;
  }
  /** Nobody holds it any more: it falls, at this speed. */
  fall(b: Free, v: V3 = [0, 0, 0], w?: V3) {
    const c = b.cycle;
    b.held = false;
    const s = c.R[1] > 0 ? -1 : 1; // the way it leans already: its left side is down
    const way = Math.abs(c.R[1]) < 0.01 ? (Math.random() < 0.5 ? -1 : 1) : s;
    const f = [c.R[6], c.R[7], c.R[8]];
    const q = 1.1 * way;
    const spin: V3 = w ?? [f[0] * -q, f[1] * -q, f[2] * -q];
    b.body = this.W.loose?.toss([c.x, c.y, c.z], c.R, v, spin) ?? null;
  }
  /** Leaves it on its leg. */
  prop(b: Free) {
    b.held = false;
    b.cycle.leg = 1;
  }
  /** those that stand, as boxes that people walk round */
  boxes() {
    return this.list
      .filter(b => b.stands)
      .map(({ cycle: c }) => ({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, vx: 0, vz: 0, hw: HW, hl: HL, zc: 0 }));
  }
  /** 120 times a second. cars: whatever drives about and can knock one over. */
  step(cars: Pusher[]) {
    for (const b of this.list) {
      const c = b.cycle;
      if (b.held) continue;
      if (b.body) {
        const [x, y, z] = foot(b.body);
        c.x = x;
        c.y = y;
        c.z = z;
        c.R = b.body.R;
        continue;
      }
      if (!this.W.here(c.x, c.z)) continue;
      const hit = cars.find(o => o.y - c.y < 0.8 && c.y - o.y < 2 && /* no car that flies over it */ Math.hypot(o.vx, o.vz) > 0.15 && touches(o, c));
      if (!hit) continue;
      const s = Math.hypot(hit.vx, hit.vz);
      const side = Math.sign((c.x - hit.x) * hit.vz - (c.z - hit.z) * hit.vx) || 1;
      const v: V3 = [hit.vx * 0.7 + (hit.vz / s) * side * 0.4, Math.min(1.8, s * 0.15), hit.vz * 0.7 - (hit.vx / s) * side * 0.4];
      this.fall(b, v, [hit.vz * 0.5, side * Math.min(4, s * 0.3), -hit.vx * 0.5]);
    }
  }
  /** Adds them all to what the renderer draws. */
  show(out: TrafficView) {
    for (const { cycle } of this.list) this.draw(cycle, out);
  }
  draw(c: Cycle, out: TrafficView, brake = 0) {
    const j = out.ids.length;
    const M = c.matrices();
    out.ids.push(c.spec.id);
    out.first.push(out.mats.length);
    out.parts.push([['tr_', 1], ...PIECES]);
    out.mats.push(...M);
    out.paint.push(c.paint, c.paint, null, null, null, null);
    for (let k = 0; k < M.length; k++) out.owner.push(j);
    out.lamps.push(brake);
    out.at.push(c.x, c.y, c.z, c.yaw, 0.3, 0.9, 0.9, brake);
  }
}
const moves = (b: Body) => !b.asleep && (Math.hypot(...b.v) > 0.35 || Math.hypot(...b.w) > 0.8);
/** from a place to the nearest part of a bicycle, seen from above */
function distance(o: V3, R: number[], x: number, z: number) {
  const top: V3 = [o[0] + R[3] * 0.95, 0, o[2] + R[5] * 0.95];
  const f = [R[6] * 0.85, R[8] * 0.85];
  let best = 1e9;
  for (const [a, b] of [[o[0], o[2]], [(o[0] + top[0]) / 2, (o[2] + top[2]) / 2], [top[0], top[2]]]) {
    const l = f[0] * f[0] + f[1] * f[1] || 1;
    const t = clamp(((x - a) * f[0] + (z - b) * f[1]) / l, -1, 1);
    best = Math.min(best, Math.hypot(x - a - f[0] * t, z - b - f[1] * t));
  }
  return Math.max(0, best - 0.1);
}
/** whether a box on wheels reaches one that stands: three circles along it */
function touches(o: Pusher, c: Cycle) {
  const s = Math.sin(o.yaw);
  const k = Math.cos(o.yaw);
  return [-0.6, 0, 0.6].some(a => {
    const dx = c.x + c.R[6] * a - o.x;
    const dz = c.z + c.R[8] * a - o.z;
    return Math.abs(dx * k - dz * s) < o.hw + 0.16 && Math.abs(dx * s + dz * k - o.zc) < o.hl + 0.24;
  });
}
