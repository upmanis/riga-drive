// Drives a Car along a line of points as a person would: it presses the same pedals and turns the same wheel as the player does.
import type { Car, Input } from '../car';
import { clamp } from '../math';
import type { World } from '../world';

export type Point = [number, number];
/** something to steer around: an upright box that moves, or a person */
export interface Mover {
  x: number;
  z: number;
  y?: number;
  vx: number;
  vz: number;
  /** half its width, or how far it reaches to all sides */
  r: number;
  /** half its length, if it is longer than wide */
  long?: number;
  yaw?: number;
}
/** metres to the side of the line that are tried when something is in the way */
const SIDES = [0, 1.1, -1.1, 2.2, -2.2, 3.4, -3.4, 4.8, -4.8];
/** decisions a second */
const RATE = 20;
/** m/s² of braking counted on */
const BRAKE = 5.5;
/** seconds between two places at which it looks where it would be, and how quickly it turns the wheel, seconds */
const AHEAD = 0.13,
  HANDS = 0.16;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Points about `gap` metres apart on the same line, with its corners cut a little. */
export function even(line: Point[], gap = 2): Point[] {
  const out: Point[] = [];
  let last: Point | null = null;
  for (const p of line) {
    if (!last) {
      out.push((last = p));
      continue;
    }
    for (let d = Math.hypot(p[0] - last[0], p[1] - last[1]); d >= gap; d = Math.hypot(p[0] - last[0], p[1] - last[1])) {
      last = [last[0] + ((p[0] - last[0]) / d) * gap, last[1] + ((p[1] - last[1]) / d) * gap];
      out.push(last);
    }
  }
  for (let n = 0; n < 2; n++)
    for (let i = 1; i + 1 < out.length; i++) out[i] = [0, 1].map(k => (out[i - 1][k] + 2 * out[i][k] + out[i + 1][k]) / 4) as Point;
  return out;
}

/** pointing this far away from its way, rad, it turns round; with the handbrake at these speeds, m/s */
const ROUND = 1.9,
  WHIRLS = [7, 13];
export class Pilot {
  /** the side to which it is turning round with the handbrake, and for how many seconds */
  private spin = 0;
  private spun = 0;
  /** how often it had to go back because it stood against something */
  jams = 0;
  /** seconds it has not come forward although it wanted to */
  stuck = 0;
  private line: Point[] = [];
  private at = 0;
  private side = 0;
  private wait = 0;
  private back = 0;
  private rest = 0;
  private turn = 0;
  /** seconds something has stood right before it */
  private shut = 0;
  private input: Input = { throttle: 0, brake: 0, steer: 0, hand: false };
  private found = new Set<number>();

  constructor(
    private car: Car,
    private W: World,
    private movers: () => Mover[],
    /** share of the grip it uses in bends */
    private dare = 0.75,
  ) {}
  /** A new line to follow, even() points. It may begin anywhere near the car. */
  follow(line: Point[]) {
    const { x, z } = this.car;
    let best = 1e9;
    this.line = line;
    this.at = 0;
    line.slice(0, 40).forEach(([a, b], i) => {
      const d = Math.hypot(a - x, b - z);
      if (d < best) [best, this.at] = [d, i];
    });
  }
  /** Forgets what it was about to do. */
  clear() {
    this.stuck = this.shut = this.side = this.back = this.rest = this.wait = 0;
    this.line = [];
  }
  /** metres left on the line */
  get left() {
    return Math.max(0, this.line.length - 1 - this.at) * 2;
  }
  /** What to press now; most: the speed not to go beyond, m/s. */
  step(dt: number, most: number): Input {
    this.back -= dt;
    this.rest -= dt;
    if ((this.wait -= dt) <= 0) {
      this.wait += 1 / RATE;
      this.decide(most);
    }
    return this.input;
  }
  private decide(most: number) {
    const { car, line } = this,
      P = car.profile,
      v = Math.max(0, car.speed);
    if (line.length < 2 || most < 0.4) return this.stand();
    for (let n = 0; n < 12 && this.at + 1 < line.length; n++) {
      const [ax, az] = line[this.at],
        [bx, bz] = line[this.at + 1];
      if ((car.x - ax) * (bx - ax) + (car.z - az) * (bz - az) < ((bx - ax) ** 2 + (bz - az) ** 2) * 0.5) break;
      this.at++;
    }
    const { side, free, pace } = this.choose(v);
    this.side = side;
    const { alpha, bend } = this.aim(car.x, car.z, car.yaw, v, this.at, side);
    const lock = P.lock / (1 + (v / P.lockAt) ** 1.5) + P.lockLeast;
    const angle = Math.atan(bend * (P.a + P.b));
    const held = Math.sqrt(this.grip / Math.max(Math.abs(bend), 1e-4));
    let want = Math.min(most, held, this.bends(v), Math.sqrt(pace * pace + 2 * BRAKE * Math.max(0, free - 1)));
    if (most > 30) want = Math.min(want, 3 + Math.sqrt(2 * BRAKE * Math.max(0, this.left - 4))); // nobody knows what comes after the line
    if (this.whirl(alpha, v)) return;
    if (Math.abs(alpha) > 0.9) want = Math.min(want, Math.abs(alpha) > ROUND && this.room(Math.sign(alpha)) ? WHIRLS[0] + 1.5 : 5);
    // something stands right before it: after a moment it goes back to get round it, or pushes on if it cannot
    this.shut = want < 0.4 && v < 0.6 ? this.shut + 1 / RATE : 0;
    if (this.shut > 0.6) want = 2;
    // it stands against something, or has to turn round where there is no room
    this.stuck = want > 1.5 && Math.abs(car.speed) < 0.7 && this.back <= 0 ? this.stuck + 1 / RATE : this.back > 0 ? this.stuck : 0;
    const round = Math.abs(alpha) > 1.5 && v < 3;
    if (this.back <= 0 && this.rest <= 0 && (this.stuck > 0.8 || this.shut > 0.6 || round)) {
      if (!round) this.jams++;
      this.back = round ? 1.6 : 1.3;
      this.rest = this.back + 1.6;
      this.turn = -Math.sign(alpha) || 1;
      this.stuck = 0;
    }
    if (this.back > 0) {
      const shut = this.behind();
      this.input = { throttle: 0, brake: shut ? 0 : 1, steer: this.turn, hand: shut };
      if (shut && Math.abs(car.speed) < 0.3) this.back = 0;
      return;
    }
    if (want < 0.4) return this.stand();
    const more = want - v,
      busy = clamp((Math.abs(bend) * v * v) / this.grip, 0, 0.9); // tyres that hold it in a bend cannot brake as well
    this.input = {
      throttle: more > 0 ? clamp(0.25 + more * 0.5, 0, 1) : 0,
      brake: more < -0.7 && v > 0.8 ? clamp(-more / 3.5, 0.1, Math.sqrt(1 - busy * busy)) : 0,
      steer: clamp(angle / lock, -1, 1),
      hand: false,
    };
  }
  /** Turns round with the handbrake, if it goes fast enough and there is room. */
  private whirl(alpha: number, v: number) {
    if (this.spin) {
      this.spun += 1 / RATE;
      if (Math.abs(alpha) < 0.7 || v < 1 || this.spun > 2.6) this.spin = 0;
    } else if (Math.abs(alpha) > ROUND && v > WHIRLS[0] && v < WHIRLS[1] && this.back <= 0 && this.room(Math.sign(alpha))) {
      this.spin = Math.sign(alpha);
      this.spun = 0;
    }
    if (!this.spin) return false;
    this.stuck = this.shut = 0;
    this.input = { throttle: 0.6, brake: 0, steer: this.spin, hand: true };
    return true;
  }
  /** Is there room to turn round to this side? */
  private room(side: number) {
    const { car } = this,
      s = Math.sin(car.yaw),
      c = Math.cos(car.yaw),
      near = this.movers().filter(o => Math.hypot(o.x - car.x, o.z - car.z) < 16 && Math.abs((o.y ?? car.y) - car.y) < 2.5);
    for (const [a, f] of [[0, 5], [0, 8], [2.5, 6], [5, 5], [5, 1], [2.5, 2]]) {
      const x = car.x + c * a * side + s * f,
        z = car.z - s * a * side + c * f;
      if (this.wall(x, z) || this.met(near, x, z, 0.4) !== null) return false;
    }
    return true;
  }
  private stand() {
    const v = this.car.speed;
    this.stuck = this.back = this.spin = 0;
    this.input = { throttle: 0, brake: v > 0.8 ? 1 : 0, steer: 0, hand: Math.abs(v) <= 0.8 };
  }
  /** a place d metres ahead on the line, and `side` metres to the side of it */
  private point(d: number, side: number, at = this.at): Point {
    const { line } = this,
      i = Math.min(line.length - 2, Math.max(at, 0) + Math.floor(d / 2)),
      t = Math.min(1, (d - 2 * (i - at)) / 2),
      [ax, az] = line[i],
      [bx, bz] = line[i + 1],
      l = Math.hypot(bx - ax, bz - az) || 1;
    return [ax + (bx - ax) * t + ((bz - az) / l) * side, az + (bz - az) * t - ((bx - ax) / l) * side];
  }
  /** the sideways pull it dares, m/s² */
  private get grip() {
    const { car, W } = this,
      ground = W.field(1, car.x, car.z, car.y) > 0 ? 2 : W.field(3, car.x, car.z, car.y) > 0 ? 1 : 0;
    return car.profile.grip[ground] * (1 - 0.3 * car.wet) * this.dare * 9.81;
  }
  /** Where to steer from a place, at point `at` of the line: the angle to turn by, and how sharp the bend is, 1/m. */
  private aim(x: number, z: number, yaw: number, v: number, at: number, side: number) {
    const [tx, tz] = this.point(clamp(3.6 + 0.36 * v, 4.5, 17), side, at),
      alpha = wrap(Math.atan2(tx - x, tz - z) - yaw),
      far = Math.max(2, Math.hypot(tx - x, tz - z));
    return { alpha, bend: (2 * Math.sin(clamp(alpha, -1.5, 1.5))) / far };
  }
  /** The fastest that still leaves time to slow down for every bend in reach. */
  private bends(v: number) {
    const { line, grip } = this;
    let most = 99;
    for (let i = Math.max(3, this.at - 1), n = 0; i + 3 < line.length && n * 2 < 12 + (v * v) / BRAKE / 1.6; i++, n++) {
      const [a, b, c] = [line[i - 3], line[i], line[i + 3]];
      const bend = Math.abs(wrap(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))) / 6;
      most = Math.min(most, Math.sqrt(Math.max(9, grip / Math.max(bend, 1e-4)) + 2 * BRAKE * n * 2));
    }
    return most;
  }
  /** Which side of the line keeps it clear for longest, how far, and how fast what ends it moves on. */
  private choose(v: number) {
    const { car } = this,
      reach = Math.max(14, v * 2),
      near = this.movers().filter(o => Math.hypot(o.x - car.x, o.z - car.z) < reach + 12 && Math.abs((o.y ?? car.y) - car.y) < 2.5);
    let best = { side: 0, free: 99, pace: 0, cost: 1e9 };
    for (const side of SIDES) {
      const { free, pace, off } = this.roll(near, side, v, reach);
      let cost = Math.abs(side) * 0.22 + Math.abs(side - this.side) * 0.12 + off * 0.12;
      if (free < 90) cost += 6 * (1 - free / reach) + 1.5 - Math.min(1.4, pace * 0.1);
      if (cost < best.cost) best = { side, free, pace, cost };
    }
    return best;
  }
  /** Drives on in thought, keeping to one side of the line. free: metres until it meets something; off: places beside the road. */
  private roll(near: Mover[], side: number, v: number, reach: number) {
    const { car, line, grip } = this,
      B = car.body,
      P = car.profile,
      go = Math.max(v, 5),
      tight = Math.min(Math.tan(P.lock / (1 + (go / P.lockAt) ** 1.5) + P.lockLeast) / (P.a + P.b), (grip * 1.1) / (go * go)),
      ds = go * AHEAD,
      ends = [B.zc + B.hl - B.hw * 0.7, B.zc - B.hl + B.hw];
    let { x, z, yaw } = car,
      { at } = this,
      bend = Math.tan(car.steer) / (P.a + P.b),
      off = 0;
    for (let s = ds, t = AHEAD; s < reach && at + 2 < line.length; s += ds, t += AHEAD) {
      const to = clamp(this.aim(x, z, yaw, go, at, side).bend, -tight, tight);
      bend += (to - bend) * Math.min(1, AHEAD / HANDS);
      yaw += bend * ds;
      const ux = Math.sin(yaw),
        uz = Math.cos(yaw);
      x += ux * ds;
      z += uz * ds;
      while (at + 2 < line.length) {
        const [a, b] = [line[at], line[at + 1]];
        if ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1]) < ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) * 0.5) break;
        at++;
      }
      for (const e of ends) {
        const [px, pz] = [x + ux * e, z + uz * e];
        if (this.wall(px, pz, s < 3 ? -0.1 : 0.12)) return { free: s, pace: 0, off };
        const pace = this.met(near, px, pz, t);
        if (pace !== null) return { free: s, pace, off };
      }
      if (this.W.field(0, x, z, car.y) < 0) off++; // the pavement, if it has to be
    }
    return { free: 99, pace: 0, off };
  }
  /** a wall or a tree at this place, or the water */
  wall(x: number, z: number, room = 0.12) {
    const { W, car, found } = this,
      r = car.body.hw + room;
    if (W.field(2, x, z, car.y) > -0.8) return true;
    found.clear();
    for (const i of W.near(W.segGrid, x, z, r, found, car.y)) {
      const S = W.segs,
        o = i * 4,
        ex = S[o + 2] - S[o],
        ez = S[o + 3] - S[o + 1],
        t = clamp(((x - S[o]) * ex + (z - S[o + 1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      if (Math.hypot(x - S[o] - ex * t, z - S[o + 1] - ez * t) < r) return true;
    }
    found.clear();
    for (const i of W.near(W.cirGrid, x, z, r, found, car.y)) {
      const o = i * 3;
      if (Math.hypot(x - W.circles[o], z - W.circles[o + 1]) < r + W.circles[o + 2]) return true;
    }
    return false;
  }
  /** Somebody is there in t seconds: how fast they go the way the car points; null: nobody. */
  private met(near: Mover[], x: number, z: number, t: number) {
    const { car } = this,
      r = car.body.hw + 0.25;
    for (const o of near) {
      const dx = x - o.x - o.vx * Math.min(t, 2),
        dz = z - o.z - o.vz * Math.min(t, 2),
        s = Math.sin(o.yaw ?? 0),
        c = Math.cos(o.yaw ?? 0);
      if (Math.abs(dx * c - dz * s) > o.r + r || Math.abs(dx * s + dz * c) > (o.long ?? o.r) + r) continue;
      return Math.max(0, o.vx * Math.sin(car.yaw) + o.vz * Math.cos(car.yaw));
    }
    return null;
  }
  /** something is right behind it, or the water */
  private behind() {
    const { car } = this,
      d = car.body.hl - car.body.zc + 0.4,
      x = car.x - Math.sin(car.yaw) * d,
      z = car.z - Math.cos(car.yaw) * d,
      near = this.movers().filter(o => Math.hypot(o.x - x, o.z - z) < 6 && Math.abs((o.y ?? car.y) - car.y) < 2.5);
    return this.wall(x, z) || this.met(near, x, z, 0) !== null;
  }
}
