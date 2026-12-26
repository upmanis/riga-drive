import type { Gait } from '../body';
import { ANL, HIL, JOINTS, KNL, LIMBS, PLANT, bend } from '../body';
import { clamp } from '../math';
import { ease } from './curve';
import { BALL, HEEL, HIGH } from './motion';
/** Steps that hold: pose() moves the feet as if everybody walked straight on at one speed. The player starts, stops and turns all the time,
 *  so here a foot on the ground stays where it came down until it is lifted, feet follow kerbs, and after a stop they are set right with a small step. */

/** how far a standing foot may be from where the pose has it, m and rad: beyond that it slides */
const FAR = 0.3,
  TWIST = 0.95;
/** a foot this far out of place is set right with a step of its own: standing still, and on the move */
const OFF = 0.055,
  TURNED = 0.42,
  LATE = 0.17,
  WOUND = 0.6;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Foot {
  down: boolean;
  /** where it came down, and the way it points there */
  x: number;
  z: number;
  yaw: number;
  /** how far it is from the place of the pose, in the city */
  dx: number;
  dz: number;
  turn: number;
  /** how high the ground under it is, seen from the person */
  up: number;
  /** a step that sets it right: 0 to 1, or -1 */
  t: number;
  lift: number;
  /** seconds that step takes, and how high it goes, m */
  takes: number;
  tall: number;
  fromX: number;
  fromZ: number;
  fromYaw: number;
  /** where it was in the last picture, in the city, how high, and how far the toes pointed up */
  last: [number, number, number, number];
  /** what is left of that height and of that turn, 1 to 0, when they stop while it is in the air */
  drop: number;
  high: number;
  toes: number;
}
const foot = (): Foot => ({ down: false, x: 0, z: 0, yaw: 0, dx: 0, dz: 0, turn: 0, up: 0, t: -1, lift: 0, takes: 0.32, tall: 0.05, fromX: 0, fromZ: 0, fromYaw: 0, last: [0, 0, 0, 0], drop: 0, high: 0, toes: 0 });

export class Steps {
  readonly feet = [foot(), foot()];
  private fresh = true;
  private still = 0;
  private sunk = 0;
  /** the way they looked in the last picture, and how high they stood */ private faced = 0;
  private high = 0;
  /** how far the body is above where it would be on level ground */ private borne = 0;
  /** the last picture was of somebody who walks, too */ private airs = false;
  /** `quick`: the player, who sets the feet down and right at once when the walk ends, without lifting a foot twice */
  constructor(private quick = false) {}
  /** forgets where the feet are: the person has been put somewhere else, or did something other than walking */
  reset() {
    this.fresh = true;
    this.airs = false;
  }

  /** Right after pose(): moves the feet in J and `dir` to where they stand. `ground` gives the height of the street. */
  hold(g: Gait, J: Float32Array, dir: Float32Array, dt: number, ground: (x: number, z: number) => number) {
    const [, , L1, L2] = LIMBS[g.variant],
      REACH = (L1 + L2) * 0.998,
      C = Math.cos(g.yaw),
      S = Math.sin(g.yaw),
      busy = this.feet.some(f => f.t >= 0 && (!this.quick || f.t < 0.7));
    this.still = g.v < 0.12 ? this.still + dt : 0;
    // who turns on the spot lifts the feet for it
    const clear = this.quick && dt ? 0.05 * clamp(Math.abs(wrap(g.yaw - this.faced)) / dt / 4, 0, 1) * clamp(1.4 - g.v * 1.4, 0, 1) * g.scale : 0;
    this.faced = g.yaw;
    // the ground does not go up and down with the body
    const rose = this.quick && !this.fresh ? clamp(g.y - this.high, -0.1, 0.1) : 0;
    this.high = g.y;
    let worst = -1,
      most = 0;
    for (const k of [0, 1]) {
      const f = this.feet[k],
        bx = PLANT[k * 3 + 1] * g.scale,
        bz = PLANT[k * 3 + 2] * g.scale,
        x = g.x + bx * C + bz * S,
        z = g.z - bx * S + bz * C,
        down = PLANT[k * 3] > 0;
      if (this.fresh || (Math.hypot(f.x - x, f.z - z) > 1.5 && f.down))
        Object.assign(f, foot(), { down, x, z, yaw: g.yaw, up: this.level(g, ground, x, z) });
      if (!down) f.t = -1; // the walk lifts it anyway, from where it is: dx and dz stay
      if (f.t >= 0) {
        f.t += dt / (g.v < 0.12 ? f.takes : 0.2);
        const e = ease(clamp(f.t, 0, 1));
        f.x = f.fromX + (x - f.fromX) * e;
        f.z = f.fromZ + (z - f.fromZ) * e;
        f.yaw = f.fromYaw + wrap(g.yaw - f.fromYaw) * e;
        if (f.t >= 1) f.t = -1;
      } else if (down && !f.down) {
        f.x = x + f.dx;
        f.z = z + f.dz;
        f.yaw = g.yaw + f.turn;
        if (g.v < 0.12 && this.airs) {
          // they stop with this foot in the air: it finishes its step
          f.t = 0;
          [f.fromX, f.fromZ] = f.last;
          f.x = f.fromX;
          f.z = f.fromZ;
          f.fromYaw = f.yaw;
          f.drop = 1;
          f.high = f.last[2];
          f.toes = f.last[3];
          if (this.quick) {
            // from where it is straight down
            f.takes = 0.1 + clamp(f.high - HIGH, 0, 0.16) * 0.8;
            f.tall = 0;
          }
        }
      }
      f.down = down;
      if (down) {
        f.dx = f.x - x;
        f.dz = f.z - z;
        f.turn = wrap(f.yaw - g.yaw);
        const l = Math.hypot(f.dx, f.dz),
          a = clamp(f.turn, -TWIST, TWIST);
        if (l > FAR && f.t < 0 && g.v > 0.6) {
          f.t = 0;
          f.fromX = f.x;
          f.fromZ = f.z;
          f.fromYaw = f.yaw;
        } // braking hard: a quick step instead of sliding
        else if (l > FAR && f.t < 0) {
          f.dx *= FAR / l;
          f.dz *= FAR / l;
          f.x = x + f.dx;
          f.z = z + f.dz;
        }
        if (a !== f.turn) {
          f.turn = a;
          f.yaw = g.yaw + a;
        }
        const wrong = g.v < 0.12 ? (this.still > 0.1 ? Math.max(l / OFF, Math.abs(a) / TURNED) : 0) : Math.max(l / LATE, Math.abs(a) / WOUND);
        f.drop = f.t >= 0 && f.drop ? 1 - ease(clamp(f.t, 0, 1)) : 0;
        f.lift = f.t >= 0 ? Math.sin(Math.PI * f.t) * f.tall * g.scale : this.quick ? f.lift * Math.exp(-dt * 28) : 0;
        if (wrong > 1 && wrong > most) {
          most = wrong;
          worst = k;
        }
      } else {
        const q = Math.exp(-dt * (g.v > 2.5 ? 16 : 10));
        f.dx *= q;
        f.dz *= q;
        f.turn *= q;
        f.lift = clear + (f.lift - clear) * q;
      }
      f.up -= rose;
      if (!k) this.borne -= clamp(rose, 0, this.borne);
      f.up += (this.level(g, ground, x + f.dx, z + f.dz, g.yaw + f.turn, down ? 0 : g.v * 0.1) - f.up) * Math.min(1, dt * (down ? 30 : this.quick ? 24 : 14));
    }
    if (this.fresh) this.sunk = this.borne = 0;
    this.fresh = false;
    this.airs = true;
    if (worst >= 0 && !busy && this.feet[1 - worst].down) {
      const f = this.feet[worst];
      f.t = 0;
      if (this.quick) {
        const far = Math.hypot(f.dx, f.dz);
        f.takes = 0.22 + clamp(far, 0, FAR) * 0.25;
        f.tall = clamp(0.022 + far * 0.12 + Math.abs(f.turn) * 0.015, 0, 0.05);
      }
      f.fromX = f.x;
      f.fromZ = f.z;
      f.fromYaw = f.yaw;
    }

    // with both feet on higher ground the body comes up to them
    const both = this.quick ? Math.max(0, Math.min(this.feet[0].up, this.feet[1].up)) * 0.8 : 0;
    this.borne += (both - this.borne) * (1 - Math.exp(-dt * 10));
    if (this.borne > 1e-4) for (let j = 0; j < JOINTS; j++) if (j < ANL || j > ANL + 1) J[j * 3 + 1] += this.borne;
    // the ankles; then the body sinks as far as the standing legs need
    let need = 0;
    for (const k of [0, 1]) {
      const f = this.feet[k],
        a = (ANL + k) * 3,
        h = (HIL + k) * 3,
        d = k * 3,
        c = Math.cos(f.turn),
        s = Math.sin(f.turn),
        dx = dir[d],
        dz = dir[d + 2];
      dir[d] = dx * c + dz * s;
      dir[d + 2] = dz * c - dx * s;
      if (f.down) {
        if (f.drop) dir[d + 1] += (f.toes - dir[d + 1]) * f.drop;
        // it rolls over the heel, then over the ball, the way it points
        const tip = clamp(dir[d + 1], -1, 1),
          flatly = Math.sqrt(1 - tip * tip),
          b = tip > 0 ? HEEL : BALL,
          on = (b - b * flatly - HIGH * tip) * g.scale,
          yaw = g.yaw + f.turn;
        const bx = PLANT[d + 1] * g.scale,
          bz = PLANT[d + 2] * g.scale;
        J[a] = g.x + bx * C + bz * S + f.dx + Math.sin(yaw) * on;
        J[a + 1] = g.y + (HIGH * flatly - b * tip) * g.scale;
        if (f.drop) J[a + 1] = Math.max(J[a + 1], g.y + (f.high - f.up) * f.drop + HIGH * g.scale * (1 - f.drop));
        J[a + 2] = g.z - bx * S + bz * C + f.dz + Math.cos(yaw) * on;
      } else {
        J[a] += f.dx;
        J[a + 2] += f.dz;
      }
      J[a + 1] += f.up + f.lift;
      f.last = [J[a], J[a + 2], J[a + 1] - g.y, dir[d + 1]];
      if (!f.down || f.t >= 0) continue;
      const flat = Math.hypot(J[a] - J[h], J[a + 2] - J[h + 2]),
        R = REACH * g.scale;
      // not for a foot that is leaving
      need = Math.max(need, (J[h + 1] - J[a + 1] - Math.sqrt(Math.max(0.2, R * R - flat * flat))) * clamp(1 + dir[d + 1] * 2.5, 0, 1));
    }
    need = Math.min(need, 0.1);
    this.sunk = need > this.sunk ? Math.min(need, this.sunk + dt * 1.2) : need + (this.sunk - need) * Math.exp(-dt * 9);
    for (let j = 0; j < JOINTS; j++) if (j < KNL || j > ANL + 1) J[j * 3 + 1] -= this.sunk;
    for (const k of [0, 1]) {
      const h = (HIL + k) * 3,
        n = (KNL + k) * 3,
        d = k * 3,
        // a foot that is turned far aside does not take the knee across
        over = 0.18 * clamp((Math.abs(this.feet[k].turn) - 0.4) / 0.4, 0, 1); // knees go where they went, and a little the way the foot points
      bend(
        J,
        HIL + k,
        KNL + k,
        ANL + k,
        L1 * g.scale,
        L2 * g.scale,
        J[n] - J[h] + dir[d] * 0.25 + S * over,
        J[n + 1] - this.sunk - J[h + 1],
        J[n + 2] - J[h + 2] + dir[d + 2] * 0.25 + C * over,
      );
    }
  }
  /** the height of the ground there; for the player it is the highest under the whole foot, and in front of one in the air */
  private level(g: Gait, ground: (x: number, z: number) => number, x: number, z: number, yaw = g.yaw, ahead = 0) {
    const at = (l: number) => {
      const h = ground(x + Math.sin(yaw) * l, z + Math.cos(yaw) * l) - g.y;
      return Math.abs(h) < 0.3 ? h : 0;
    };
    return this.quick ? Math.max(at(HEEL), at(BALL + 0.05 + ahead)) : at(0);
  }
}
