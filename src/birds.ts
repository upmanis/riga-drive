// Pigeons and gulls: they walk about, peck, fly up from cars and people, circle and come back. The player's car can kill them.
// Their shapes are in bird-model.ts, their colours in birds.wgsl, and where they live in bird-places.ts.
import { FEATHER, GULL, PIGEON, SIZES } from './bird-model';
import { RIVER, SQUARE, clear, flocksOf, stands, type Flock } from './bird-places';
import type { Car } from './car';
import type { Crowd } from './crowd';
import type { Place3 } from './focus';
import { FLESH } from './impact';
import { clamp, mix } from './math';
import type { World } from './world';

export const BIRDS = 640 /* at most */,
  FEATHERS = 120,
  /* the same as FLOCK in birds.wgsl */ PLACES = BIRDS + FEATHERS,
  /** numbers for each: see Bird in birds.wgsl */ POSE = 20,
  /** kind of a place without a bird */ NOBODY = 255;
/** What the simulation hands over for each picture. */
export interface BirdView {
  /** places in use */ n: number;
  kind: Uint8Array;
  pose: Float32Array<ArrayBuffer>;
  /** of the picture before */ prev: Float32Array<ArrayBuffer>;
}

/** metres around the player with birds on the ground, with birds in the air, and until they are given up */
const REACH = 125,
  HIGH = 190,
  GONE = 20;
const G = 9.81,
  TAU = 2 * Math.PI;
/** a car this slow only shoves them, m/s */ const HARMLESS = 2.2;
/** by kind, pigeon and gull */
const FLY = [
  { cruise: 10.5, climb: 3.9, beat: 7.5, wide: 0.95, walk: 0.3, run: 1.3, stride: 0.15 },
  { cruise: 9, climb: 3.2, beat: 3.4, wide: 0.62, walk: 0.36, run: 1.4, stride: 0.24 },
];

type Drawn = 'open' | 'arm' | 'hand' | 'fan' | 'tuck' | 'pitch' | 'roll' | 'up' | 'out' | 'nod' | 'look' | 'step';
type Doing = 'ground' | 'fly' | 'land' | 'dead';
export class Bird {
  here = false;
  kind = PIGEON;
  flock!: Flock;
  x = 0;
  /** of the feet; of the middle of the body when dead */ y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  pitch = 0;
  roll = 0;
  doing: Doing = 'ground';
  /** what it does on the ground */ mood: 'stand' | 'walk' | 'peck' = 'stand';
  /** seconds in this state, and when it ends */ since = 0;
  until = 0;
  /** where it belongs, and where it walks or lands */ hx = 0;
  hz = 0;
  tx = 0;
  tz = 0;
  hurry = false;
  /** seconds before a car arrives at which it flies up. The least are too late for a fast one */ nerve = 0.5;
  /** seconds until it follows others into the air */ alarm = 0;
  /** until it next looks for danger or walls */ think = 0;
  /** metres to the next wall ahead, and the way round it */ free = 99;
  veer = 0;
  veering = 0;
  /** circling: metres above the ground, metres from the middle, which way round */ height = 20;
  ring = 20;
  way = 1;
  glide = 0;
  beat = 0;
  phase = 0;
  size = 1;
  seed = 0;
  // what is drawn; each follows what the bird does, so that nothing jumps
  open = 0;
  arm = 0;
  hand = 0;
  fan = 0;
  up = 0;
  out = 0;
  nod = 0;
  look = 0;
  aside = 0;
  tuck = 0;
  step = 0;
  /** dead: how it spins, how it comes to lie, and whether a wheel went over it */ spinP = 0;
  spinR = 0;
  lie = 0;
  limp = 0;
  flat = 0;
  blood = 0;
  rest = false;
}
interface Feather {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  seed: number;
  turn: number;
}

/** A chance of its own, so that birds do not disturb the course of people and traffic. */
function chance() {
  let s = 20261225;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Birds {
  list = Array.from({ length: BIRDS }, () => new Bird());
  view: BirdView = {
    n: 0,
    kind: new Uint8Array(PLACES).fill(NOBODY),
    pose: new Float32Array(PLACES * POSE),
    prev: new Float32Array(PLACES * POSE),
  };
  /** birds the player has run over */ kills = 0;
  private squares = new Map<string, { i: number; j: number; /** are its birds here? */ air: boolean; ground: boolean; flocks: Flock[] }>();
  /** those the car could touch before the next picture */ private close: Bird[] = [];
  /** the other cars, as they are in this picture */ private cars: ReturnType<Crowd['others']> = [];
  private feathers: (Feather | null)[] = Array.from({ length: FEATHERS }, () => null);
  private feather = 0;
  /** the place is new to the player: all birds may come at once, as soon as the ground is there */ private empty = true;
  private lastX = NaN;
  private lastZ = NaN;

  constructor(
    private W: World,
    private car: Car,
    private crowd: Crowd,
    private on = true,
    /** whether everything within r metres is loaded */ private ready: (x: number, z: number, r: number) => boolean = () => true,
    private rnd: () => number = chance(),
  ) {}
  private get focus(): Place3 {
    return this.crowd.focus;
  }

  // ---------- once per picture ----------
  frame(dt: number) {
    const V = this.view;
    if (!this.on) return;
    V.prev.set(V.pose);
    this.settle();
    this.cars = this.crowd.others();
    this.close.length = 0;
    const c = this.car,
      reach = c.body.hl + 3 + Math.hypot(c.vx, c.vz) * 0.12;
    this.list.forEach((b, k) => {
      if (!b.here) return;
      b.since += dt;
      if (b.doing === 'ground') this.walk(b, dt);
      else if (b.doing === 'fly') this.fly(b, dt);
      else if (b.doing === 'land') this.land(b, dt);
      else this.tumble(b, dt);
      if (c.on && Math.abs(b.x - c.x) < reach && Math.abs(b.z - c.z) < reach && Math.abs(b.y - c.y) < 4) this.close.push(b);
      this.show(b, k);
    });
    this.drift(dt);
  }

  /** Brings the flocks of squares that come within reach, and sends away those left behind. */
  private settle() {
    const { x, z } = this.focus,
      away = (i: number, j: number) => Math.hypot((i + 0.5) * SQUARE - x, (j + 0.5) * SQUARE - z);
    if (!(Math.hypot(x - this.lastX, z - this.lastZ) < 25)) this.empty = true;
    this.lastX = x;
    this.lastZ = z;
    for (const [key, s] of this.squares) {
      const d = away(s.i, s.j);
      if (d > HIGH + GONE) this.squares.delete(key);
      else if (d <= REACH + GONE || !s.ground) continue;
      else s.ground = false;
      for (const b of this.list) if (b.here && s.flocks.includes(b.flock) && (d > HIGH + GONE || b.flock.home !== 'air')) this.leave(b);
    }
    let quota = this.empty ? Infinity : 3,
      whole = true,
      room = this.list.reduce((n, b) => n + +!b.here, 0);
    const n = Math.ceil(HIGH / SQUARE),
      [ci, cj] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)];
    for (let i = ci - n; i <= ci + n && quota > 0; i++)
      for (let j = cj - n; j <= cj + n && quota > 0; j++) {
        const d = away(i, j),
          key = `${i},${j}`,
          known = this.squares.get(key);
        if (d > HIGH || (known?.air && (known.ground || d > REACH))) continue;
        if (!this.ready((i + 0.5) * SQUARE, (j + 0.5) * SQUARE, 122)) {
          whole = false;
          continue;
        }
        const s = known ?? { i, j, air: false, ground: false, flocks: flocksOf(this.W, i, j) },
          due = s.flocks.filter(f => (f.home === 'air' ? !s.air : !s.ground && d <= REACH)),
          fits = due.reduce((n, f) => n + f.at.length, 0) <= room;
        this.squares.set(key, s);
        if (!known || fits) quota--;
        /* no room for them: they come once others have left */ if (!fits) continue;
        for (const f of due) {
          this.arrive(f);
          room -= f.at.length;
        }
        s.air = true;
        s.ground ||= d <= REACH;
      }
    if (whole) this.empty = false;
  }
  private leave(b: Bird) {
    b.here = false;
    this.view.kind[this.list.indexOf(b)] = NOBODY;
  }
  private arrive(f: Flock) {
    for (const [x, z] of f.at) {
      const k = this.list.findIndex(b => !b.here);
      if (k < 0) return;
      const b = (this.list[k] = new Bird()),
        r = this.rnd;
      Object.assign(b, { here: true, kind: f.kind, flock: f, x, z, hx: x, hz: z });
      b.size = (f.kind === GULL ? 1.16 : 1.04) + r() * 0.14;
      b.y = f.home === 'water' ? this.floats(b) : this.floor(x, z, f.y);
      b.seed = 0.01 + r() * 0.98;
      b.yaw = r() * TAU;
      b.phase = r();
      b.beat = r() * TAU;
      b.nerve = 0.14 + r() ** 1.6 * 0.66;
      b.until = r() * 4;
      b.think = r() * 0.15;
      b.way = r() < 0.5 ? -1 : 1;
      b.height = f.kind === GULL ? 24 + r() * 14 : 23 + r() * 8;
      b.ring = 13 + r() * 15;
      if (f.home === 'air') {
        b.ring = f.r + r() * 6;
        /* above the roofs, see steer */ b.height = 38 + r() * 20;
        const a = r() * TAU;
        b.x += Math.sin(a) * b.ring;
        b.z += Math.cos(a) * b.ring;
        b.y = f.y + b.height;
        b.vx = Math.cos(a) * 8 * b.way;
        b.vz = -Math.sin(a) * 8 * b.way;
        b.yaw = Math.atan2(b.vx, b.vz);
        b.doing = 'fly';
        b.until = Infinity;
        b.open = b.tuck = 1;
      }
      this.show(b, k);
      this.fresh(k);
    }
  }
  /** nothing to compare it with in the picture before */
  private fresh(k: number) {
    this.view.prev.copyWithin(k * POSE, 0, 0);
    this.view.prev.set(this.view.pose.subarray(k * POSE, (k + 1) * POSE), k * POSE);
  }
  /** what one can stand on, for somebody at height y; over water its surface */
  private floor(x: number, z: number, y?: number) {
    const h = this.W.groundH(x, z, y);
    return this.W.field(2, x, z, y) > 0 ? Math.max(h, RIVER) : h;
  }
  private floats(b: Bird) {
    return RIVER - SIZES[b.kind].draught * b.size;
  }

  // ---------- on the ground ----------
  private walk(b: Bird, dt: number) {
    const K = FLY[b.kind],
      swims = b.flock.home === 'water';
    if (this.scared(b, dt)) return this.start(b);
    if (b.since > b.until) this.next(b);
    let v = 0;
    if (b.mood === 'walk') {
      const dx = b.tx - b.x,
        dz = b.tz - b.z,
        l = Math.hypot(dx, dz);
      if (l < 0.04) b.until = 0;
      else {
        const off = wrap(Math.atan2(dx, dz) - b.yaw),
          turn = clamp(off, -dt * 7, dt * 7);
        b.yaw = wrap(b.yaw + turn);
        v = Math.min(l / dt, (b.hurry ? K.run : K.walk) * (swims ? 0.6 : 1) * Math.max(0, Math.cos(off)));
        b.x += (dx / l) * v * dt;
        b.z += (dz / l) * v * dt;
        if (!swims) b.y = this.W.groundH(b.x, b.z, b.y);
      }
    }
    b.phase += (v * dt) / (K.stride * b.size);
    if (swims) b.y = this.floats(b) + Math.sin(b.since * 1.9 + b.seed * 40) * 0.012;
    const pecks = b.mood === 'peck' ? clamp(Math.sin(b.since * (b.kind === GULL ? 5 : 8.5)) * 1.8 + 0.5, 0, 1) : 0,
      big = b.kind === GULL ? 1.65 : 1,
      /* a pigeon holds its head still in the world, then throws it forward, twice in each pair of steps */ p = (((b.phase * 2) % 1) + 1) % 1,
      bob = v > 0.05 && b.kind === PIGEON ? 0.014 * (p < 0.72 ? 1 - (2 * p) / 0.72 : ((p - 0.72) / 0.28) * 2 - 1) : 0;
    this.ease(b, dt, 9, { open: 0, arm: 0, hand: 0, fan: 0, tuck: swims ? 1 : 0, roll: 0, look: pecks ? 0 : b.aside });
    this.ease(b, dt, 20, { pitch: -0.9 * pecks, nod: -0.45 * pecks, up: -0.05 * big * pecks, out: 0.09 * big * pecks + bob });
    b.step = v > 0.02 && !swims ? Math.sin(b.phase * TAU) * 0.55 : b.step * Math.exp(-dt * 10);
  }
  /** What to do next. Pigeons are seldom still, gulls stand a lot. */
  private next(b: Bird) {
    const r = this.rnd,
      q = r(),
      f = b.flock;
    b.since = 0;
    b.hurry = false;
    b.aside = (r() - 0.5) * 2.2;
    b.until = 0.7 + r() * (b.kind === GULL ? 5 : 2);
    b.mood = 'stand';
    if (f.home === 'ground' && q < (b.kind === GULL ? 0.18 : 0.38)) b.mood = 'peck';
    else if (q < (b.kind === GULL ? 0.45 : 0.85)) this.stroll(b, f.x + (r() - 0.5) * 2 * f.r, f.z + (r() - 0.5) * 2 * f.r);
  }
  private stroll(b: Bird, x: number, z: number, hurry = false) {
    if (b.flock.home === 'ground' && (!stands(this.W, b.flock, x, z) || !clear(this.W, b.x, b.z, x, z, b.y))) return false;
    Object.assign(b, { mood: 'walk', tx: x, tz: z, hurry, since: 0, until: 9 });
    return true;
  }

  /** Does it have to fly up now? */
  private scared(b: Bird, dt: number) {
    if (b.alarm > 0 && (b.alarm -= dt) <= 0) return true;
    const c = this.car;
    if (c.on && this.comes(b, c, b.nerve, c.body.hw + 0.6)) return true;
    if ((b.think -= dt) > 0) return false;
    b.think = 0.1 + this.rnd() * 0.08;
    for (const o of this.cars) if (this.comes(b, o, 1.3, o.hw + 0.3)) return true;
    for (const p of this.crowd.folk) {
      const dx = b.x - p.x,
        dz = b.z - p.z;
      if (!p.here || Math.abs(dx) > 2.6 || Math.abs(dz) > 2.6 || Math.abs(p.y - b.y) > 2) continue;
      const l = Math.hypot(dx, dz) || 1;
      if (p.v > 2.2 && l < 2.6) return true;
      if (l > 0.9 || (b.mood === 'walk' && b.hurry)) continue;
      /* somebody walks by: a few quick steps aside */ if (!this.stroll(b, b.x + (dx / l) * 0.9, b.z + (dz / l) * 0.9, true) && l < 0.4) return true;
    }
    return false;
  }
  /** Is this car about to come through here? */
  private comes(b: Bird, c: { x: number; y?: number; z: number; vx: number; vz: number }, ahead: number, wide: number) {
    const dx = b.x - c.x,
      dz = b.z - c.z,
      s = Math.hypot(c.vx, c.vz);
    if (s < 1 || Math.abs(dx) > 60 || Math.abs(dz) > 60 || Math.abs((c.y ?? b.y) - b.y) > 2.5) return false;
    const along = (dx * c.vx + dz * c.vz) / s,
      off = Math.abs(dx * c.vz - dz * c.vx) / s;
    return along > -1 && along < s * ahead + 2.6 && off < wide;
  }

  // ---------- in the air ----------
  /** Up, away from the car, the way that has most room; the others follow. */
  private start(b: Bird) {
    const c = this.car,
      s = Math.hypot(c.vx, c.vz),
      near = c.on && s > 1 && Math.hypot(b.x - c.x, b.z - c.z) < 40,
      side = Math.sign((b.x - c.x) * c.vz - (b.z - c.z) * c.vx) || 1,
      from = near ? Math.atan2(side * c.vz + c.vx * 0.7, -side * c.vx + c.vz * 0.7) : b.yaw + (this.rnd() - 0.5);
    let best = -1,
      a = from;
    for (const t of [0, 0.5, -0.5, 1.1, -1.1, 2.2, -2.2]) {
      const q = from + t + (this.rnd() - 0.5) * 0.3,
        free = this.W.ray(b.x, b.z, Math.sin(q), Math.cos(q), 14, b.y);
      if (free <= best) continue;
      best = free;
      a = q;
      if (free >= 14) break;
    }
    b.veer = a;
    b.veering = 0.9;
    b.free = best;
    b.vx = Math.sin(a) * 1.6;
    b.vz = Math.cos(a) * 1.6;
    b.vy = 1.8;
    Object.assign(b, { doing: 'fly', since: 0, until: 11 + this.rnd() * 16, alarm: 0, think: 0.1, glide: 0, hurry: false });
    this.warn(b, 3, 0.6);
  }
  /** Birds within r metres fly up too, within t seconds. */
  private warn(b: Bird, r: number, t: number) {
    for (const o of this.list) {
      if (!o.here || o === b || o.doing !== 'ground' || o.alarm > 0) continue;
      const d = Math.hypot(o.x - b.x, o.z - b.z);
      if (d < r && Math.abs(o.y - b.y) < 3) o.alarm = 0.05 + (d / r) * t * 0.5 + this.rnd() * t;
    }
  }
  private fly(b: Bird, dt: number) {
    const K = FLY[b.kind],
      f = b.flock,
      soars = f.home === 'air',
      dx = b.x - f.x,
      dz = b.z - f.z,
      r = Math.hypot(dx, dz) || 1,
      h = b.y - this.floor(b.x, b.z, b.y),
      /* round the place where they live, and back to the circle when off it */ back = clamp((b.ring - r) / 8, -1.5, 1.5);
    let a = Math.atan2((dz / r) * b.way + (dx / r) * back, (-dx / r) * b.way + (dz / r) * back);
    if (b.veering > 0) {
      b.veering -= dt;
      a = b.veer;
    }
    const speed = Math.hypot(b.vx, b.vz),
      wall = h < 34;
    b.free -= speed * dt;
    if (wall && ((b.think -= dt) <= 0 || b.free < 1)) this.steer(b, a);
    if (b.veering > 0) a = b.veer;
    const fast = Math.min(soars ? K.cruise * 0.8 : K.cruise, wall ? Math.max(0, b.free - 0.6) * 1.1 : Infinity),
      pull = 1 - Math.exp(-dt * (b.since < 1 ? 5 : 2.2)),
      was = b.yaw,
      top = f.y + b.height - b.y;
    b.vx += (Math.sin(a) * fast - b.vx) * pull;
    b.vz += (Math.cos(a) * fast - b.vz) * pull;
    b.vy += (clamp(top * 0.6, h < 6 ? 1 : -2.5, K.climb) - b.vy) * (1 - Math.exp(-dt * (b.since < 1 ? 9 : 2)));
    this.move(b, dt);
    if (Math.hypot(b.vx, b.vz) > 0.3) b.yaw = wrap(b.yaw + clamp(wrap(Math.atan2(b.vx, b.vz) - b.yaw), -dt * 7, dt * 7));
    // beats on the way up, and glides in between when it is up there
    b.glide -= dt;
    if (b.glide < (b.kind === GULL ? -1.6 : -3.5) && b.vy < 0.8) b.glide = (b.kind === GULL ? 1.5 : 0.4) + this.rnd() * (soars ? 5 : 1);
    this.flap(b, dt, b.glide > 0 && b.vy < 1 ? 0 : b.since < 1.5 ? 1 : 0.72, b.since < 1.5 ? 1.25 : 1);
    this.ease(b, dt, 4, { pitch: -0.12 + b.vy * 0.11, roll: clamp((-wrap(b.yaw - was) / dt) * 0.35, -0.8, 0.8), fan: b.since < 1 ? 1.4 : 0.25 });
    this.stretch(b, dt);
    if (!soars && b.since > b.until) this.home(b);
  }
  /** Looks how far the next wall is, and for a way round it. Above 34 m only towers are left, and those are few. */
  private steer(b: Bird, a: number) {
    const sees = (q: number) => this.W.ray(b.x, b.z, Math.sin(q), Math.cos(q), 16, b.y);
    b.think = 0.12 + this.rnd() * 0.06;
    let best = sees(a),
      to = a;
    if (best < 9)
      for (const t of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
        const free = sees(a + t * b.way);
        if (free <= best) continue;
        best = free;
        to = a + t * b.way;
        if (free > 13) break;
      }
    if (to !== a) {
      b.veer = to;
      b.veering = 0.5;
    }
    /* what lies in the way it still moves counts too */ const v = Math.hypot(b.vx, b.vz);
    b.free = v > 0.5 ? Math.min(best, this.W.ray(b.x, b.z, b.vx / v, b.vz / v, 16, b.y) + 0.3) : best;
  }
  /** On by its speed, but never through a wall. */
  private move(b: Bird, dt: number) {
    const s = Math.hypot(b.vx, b.vz) * dt;
    if (s > 1e-4 && b.y - b.flock.y < 34) {
      const l = s / dt;
      if (this.W.ray(b.x, b.z, b.vx / l, b.vz / l, s + 0.25, b.y) < s + 0.25) {
        b.vx = b.vz = 0;
        b.think = 0;
      }
    }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y = Math.max(b.y + b.vy * dt, this.floor(b.x, b.z, b.y));
  }
  private flap(b: Bird, dt: number, much: number, fast: number) {
    const K = FLY[b.kind];
    b.beat += dt * TAU * K.beat * fast * (much ? 1 : 0.15);
    const s = Math.sin(b.beat) * much,
      q = 1 - Math.exp(-dt * (much ? 60 : 6));
    b.arm += (0.14 + s * K.wide - b.arm) * q;
    b.hand += (-0.12 + Math.sin(b.beat - 1.2) * much * K.wide * 0.75 - b.hand) * q;
    b.open += (1 - b.open) * (1 - Math.exp(-dt * 16));
  }
  /** neck and legs as in flight */
  private stretch(b: Bird, dt: number) {
    const big = b.kind === GULL ? 1.65 : 1;
    this.ease(b, dt, 6, { up: -0.068 * big, out: 0.028 * big, nod: 0.05, look: 0, tuck: 1, step: 0 });
  }
  /** Heads for its place on the ground, if the player leaves it in peace: first to a point above, then down along a way without walls. */
  private home(b: Bird) {
    const c = this.focus,
      f = b.flock,
      d = Math.hypot(b.hx - c.x, b.hz - c.z);
    b.until = b.since + 2 + this.rnd() * 3;
    if (d < 9 || (d < 45 && Math.hypot(c.vx, c.vz) > 4)) return;
    if (this.cars.some(o => Math.hypot(b.hx - o.x, b.hz - o.z) < o.hl + 2)) return;
    const from = Math.atan2(b.x - b.hx, b.z - b.hz);
    let best = 0,
      a = from;
    if (f.home === 'ground')
      for (const t of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
        const free = this.W.ray(b.hx, b.hz, Math.sin(from + t), Math.cos(from + t), 20, f.y);
        if (free <= best) continue;
        best = free;
        a = from + t;
        if (free >= 20) break;
      }
    else best = 20;
    if (best < 2) return;
    b.tx = b.hx + Math.sin(a) * (best - 1);
    b.tz = b.hz + Math.cos(a) * (best - 1);
    Object.assign(b, { doing: 'land', since: 0, mood: 'stand' });
  }
  private land(b: Bird, dt: number) {
    const f = b.flock,
      high = f.y + 25;
    // mood tells the two parts apart: 'stand' on the way to the point above, 'walk' on the way down
    const down = b.mood === 'walk',
      end = f.home === 'water' ? this.floats(b) : this.floor(b.hx, b.hz, f.y),
      to = down ? [b.hx, end, b.hz] : [b.tx, high, b.tz],
      [dx, dy, dz] = [to[0] - b.x, to[1] - b.y, to[2] - b.z],
      l = Math.hypot(dx, dy, dz) || 1,
      was = b.yaw;
    if (down && l < 5 && this.car.on && this.comes(b, this.car, 1.2, this.car.body.hw + 1)) {
      this.start(b);
      return;
    }
    if (!down && b.since > 14) {
      /* it does not get there: another try later */ Object.assign(b, { doing: 'fly', since: 0, until: 6 });
      return;
    }
    if (down && l < 0.07) {
      Object.assign(b, { doing: 'ground', mood: 'stand', x: b.hx, y: end, z: b.hz, vx: 0, vy: 0, vz: 0, since: 0, until: 0.5 + this.rnd() });
      return;
    }
    if (!down && l < 1.5) b.mood = 'walk';
    const v = down ? clamp(l * 1.5, 0.7, 7) : clamp(l * 0.9, 3, FLY[b.kind].cruise),
      q = down ? 1 - Math.exp(-dt * 9) : 1 - Math.exp(-dt * 2.5);
    b.vx += ((dx / l) * v - b.vx) * q;
    b.vy += ((dy / l) * v - b.vy) * q;
    b.vz += ((dz / l) * v - b.vz) * q;
    if (down) {
      const s = Math.min(1, l / (Math.hypot(b.vx, b.vy, b.vz) * dt || 1));
      b.x += b.vx * dt * s;
      b.y += b.vy * dt * s;
      b.z += b.vz * dt * s;
    } else this.move(b, dt);
    if (Math.hypot(b.vx, b.vz) > 0.25) b.yaw = wrap(b.yaw + clamp(wrap(Math.atan2(b.vx, b.vz) - b.yaw), -dt * 6, dt * 6));
    const brakes = down && l < 3.5;
    this.flap(b, dt, brakes ? 1 : down ? 0.25 : 0.7, brakes ? 1.2 : 1);
    this.ease(b, dt, 5, { pitch: brakes ? 0.65 : down ? 0.05 : -0.1, roll: clamp((-wrap(b.yaw - was) / dt) * 0.3, -0.6, 0.6), fan: brakes ? 1.7 : 0.6 });
    this.stretch(b, dt);
    if (brakes) b.tuck = mix(b.tuck, 0.15, Math.min(1, dt * 14));
  }

  // ---------- 120 times a second ----------
  /** The player's car against the birds near it. */
  step() {
    const c = this.car;
    if (!c.on) return;
    const B = c.body,
      { bonnet, roof, boot } = c.profile.tops,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      v = Math.hypot(c.vx, c.vz);
    for (const b of this.close) {
      if (!b.here) continue;
      const dx = b.x - c.x,
        dz = b.z - c.z,
        lx = dx * k - dz * s,
        lz = dx * s + dz * k,
        h = b.y - c.y;
      if (b.doing === 'dead') {
        if (b.rest && !b.flat && v > 0.3 && h < 0.4 && this.wheel(lx, lz)) this.crush(b);
        continue;
      }
      const r = SIZES[b.kind].r * b.size,
        top = lz > bonnet[0] ? bonnet[1] : lz < boot[0] ? boot[1] : roof;
      if (h < -0.8 || h > top || Math.abs(lx) > B.hw + r || Math.abs(lz - B.zc) > B.hl + r) continue;
      if (v > HARMLESS) this.kill(b, lx, lz, v);
      else if (b.doing === 'ground') {
        /* out from under it on the nearer side, and up */ const push = (Math.sign(lx) || 1) * (B.hw + r + 0.02) - lx,
          [x, z] = this.W.solid(b.x + push * k, b.z - push * s, b.x, b.z, r, undefined, b.y);
        b.x = x;
        b.z = z;
        this.start(b);
      }
    }
  }
  private wheel(lx: number, lz: number) {
    const { tr, a, b } = this.car.profile;
    return Math.abs(Math.abs(lx) - tr) < 0.2 && Math.min(Math.abs(lz - a), Math.abs(lz + b)) < 0.3;
  }
  private kill(b: Bird, lx: number, lz: number, v: number) {
    const c = this.car,
      r = this.rnd,
      low = b.doing === 'ground' || b.y - c.y < 0.25,
      /* the bumper throws some of them; the rest go under the car */ under = low && r() < (Math.abs(Math.abs(lx) - c.profile.tr) < 0.2 ? 0.7 : 0.35),
      away = under ? 0.18 : 0.6 + r() * 0.35,
      kick = under ? 0 : (r() - 0.5) * 3 + (lx / c.body.hw) * 2,
      [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)],
      middle = b.y + SIZES[b.kind].middle * b.size;
    this.kills++;
    b.y = middle;
    b.vx = c.vx * away + kick * k;
    b.vz = c.vz * away - kick * s;
    b.vy = under ? 0.2 : 1.5 + v * (0.1 + r() * 0.17);
    const turns = under ? 3 : 7 + v * 0.5;
    Object.assign(b, { doing: 'dead', since: 0, alarm: 0, rest: false, spinP: (r() - 0.3) * turns, spinR: (r() - 0.5) * 2 * turns });
    b.lie = (r() < 0.5 ? -1 : 1) * (1.5 + r() * 1.5);
    b.limp = 0.3 + r() * 0.65;
    b.blood = clamp(0.35 + v * 0.03 + r() * 0.2, 0, 0.9);
    if (under && this.wheel(lx, lz)) this.crush(b);
    this.pluck(b, 7 + Math.min(12, v), v);
    this.crowd.spill(b.x, middle, b.z, c.vx * 0.05, c.vz * 0.05, 6 + Math.min(14, v), 0.8 + v * 0.1);
    /* a dull knock, far softer than a person */ const side = clamp(-lx / c.body.hw, -1, 1);
    if (c.hits.length < 8) c.hits.push({ v: 1 + Math.min(1.3, v * 0.06), kind: FLESH, side });
    this.warn(b, 9, 0.35);
  }
  /** A wheel goes over it. */
  private crush(b: Bird) {
    b.flat = 0.01;
    b.blood = 1;
    this.pluck(b, 5, 2);
    this.crowd.spill(b.x, b.y, b.z, 0, 0, 6, 0.8, 0.13 * b.size);
  }
  /** a bird that has been hit: through the air, along the road, and still */
  private tumble(b: Bird, dt: number) {
    if (b.flat) b.flat = Math.min(1, b.flat + dt * 14);
    const lies = 0.05 * b.size * (b.kind === GULL ? 1.4 : 1) * (1 - b.flat * 0.7),
      ground = this.floor(b.x, b.z, b.y + 0.3) + lies;
    if (!b.rest) {
      const s = Math.hypot(b.vx, b.vz),
        drag = Math.exp(-dt * 0.35);
      b.vx *= drag;
      b.vz *= drag;
      b.vy = b.vy * drag - G * dt;
      if (s * dt > 1e-4 && this.W.ray(b.x, b.z, b.vx / s, b.vz / s, s * dt + 0.12, b.y) < s * dt + 0.12) {
        /* a wall */ if (s > 5) this.pluck(b, 4, 2);
        b.vx *= -0.2;
        b.vz *= -0.2;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.pitch = wrap(b.pitch + b.spinP * dt);
      b.roll = wrap(b.roll + b.spinR * dt);
    }
    if (b.rest || b.y <= ground + 0.01) {
      b.y = ground;
      const hard = -b.vy;
      b.vy = hard > 1.2 ? hard * 0.28 : 0;
      if (hard > 2.5 && !b.rest) this.crowd.spill(b.x, b.y, b.z, b.vx * 0.05, b.vz * 0.05, 3, 0.6, 0.05);
      const rub = Math.exp(-dt * 5),
        q = 1 - Math.exp(-dt * 9);
      b.vx *= rub;
      b.vz *= rub;
      b.spinP *= rub;
      b.spinR *= rub;
      b.pitch += -b.pitch * q;
      b.roll = wrap(b.roll + wrap(b.lie - b.roll) * q);
      if (!b.rest && !b.vy && Math.hypot(b.vx, b.vz) < 0.15 && Math.abs(wrap(b.lie - b.roll)) < 0.05) {
        b.rest = true;
        b.vx = b.vz = 0;
        this.crowd.spill(b.x, b.y, b.z, 0, 0, 0, 0, 0.09 * b.size);
      }
    }
    const loose = b.rest ? 0 : Math.sin(b.since * 23 + b.seed * 9) * 0.5;
    this.ease(b, dt, 8, { open: b.limp, arm: -0.1 + loose, hand: -0.3 + loose, fan: 0.6, tuck: 0.55, up: -0.05, out: 0.02, nod: 0.5, look: 0.5, step: 0.3 });
  }

  // ---------- feathers ----------
  private pluck(b: Bird, n: number, v: number) {
    const r = this.rnd;
    for (let k = 0; k < n; k++) {
      const a = r() * TAU,
        q = r() * (1 + v * 0.12),
        slot = this.feather++ % FEATHERS;
      this.feathers[slot] = {
        x: b.x + (r() - 0.5) * 0.15,
        y: b.y + r() * 0.15,
        z: b.z + (r() - 0.5) * 0.15,
        vx: b.vx * 0.35 + Math.sin(a) * q,
        vy: 0.8 + r() * (1.2 + v * 0.08),
        vz: b.vz * 0.35 + Math.cos(a) * q,
        life: 5 + r() * 5,
        size: (b.kind === GULL ? 1.55 : 0.9) * (0.6 + r() * 0.7),
        /* above 1: white, see plumage in birds.wgsl */ seed: r() * 0.98 + (b.kind === GULL ? 1.01 : 0),
        turn: r() * TAU,
      };
      this.quill(slot);
      this.fresh(BIRDS + slot);
    }
  }
  /** They lose their speed at once and sway down. */
  private drift(dt: number) {
    let last = -1;
    this.feathers.forEach((f, k) => {
      if (!f) return;
      if ((f.life -= dt) <= 0) {
        this.feathers[k] = null;
        this.view.kind[BIRDS + k] = NOBODY;
        return;
      }
      last = k;
      const drag = Math.exp(-dt * 2.6),
        ground = this.floor(f.x, f.z, f.y + 0.3) + 0.012;
      if (f.y > ground) {
        f.vx *= drag;
        f.vz *= drag;
        f.vy = f.vy * drag - 1.9 * dt;
        f.x += (f.vx + Math.sin(f.life * 4 + f.seed * 20) * 0.25) * dt;
        f.z += (f.vz + Math.cos(f.life * 3.3 + f.seed * 30) * 0.25) * dt;
        f.y = Math.max(ground, f.y + f.vy * dt);
        f.turn += dt * 2;
      }
      this.quill(k);
    });
    if (last >= 0) this.view.n = BIRDS + last + 1;
    else this.view.n = this.list.findLastIndex(b => b.here) + 1;
  }
  private quill(k: number) {
    const f = this.feathers[k]!,
      sway = f.vy < -0.1 && f.y > this.floor(f.x, f.z, f.y + 0.3) + 0.02 ? Math.sin(f.life * 4 + f.seed * 20) * 0.7 : 0.05;
    this.view.kind[BIRDS + k] = FEATHER;
    this.view.pose.set([f.x, f.y, f.z, f.turn, sway, sway * 0.6, 0, f.size * Math.min(1, f.life * 2), 0, 0, 0, f.seed], (BIRDS + k) * POSE);
  }

  // ---------- for the picture ----------
  private ease(b: Bird, dt: number, rate: number, to: Partial<Record<Drawn, number>>) {
    const q = 1 - Math.exp(-dt * rate);
    for (const k of Object.keys(to) as (keyof typeof to)[]) b[k] += (to[k]! - b[k]) * q;
  }
  private show(b: Bird, k: number) {
    const y = b.doing === 'dead' ? b.y - SIZES[b.kind].middle * b.size : b.y;
    this.view.kind[k] = b.kind;
    this.view.pose.set(
      [b.x, y, b.z, b.yaw, b.pitch, b.roll, b.open, b.size, b.arm, b.hand, b.fan, b.seed, b.up, b.out, b.nod, b.look, b.step, b.tuck, b.flat, b.blood],
      k * POSE,
    );
  }
}
/** for the list of assets in the admin pages */
export { FLY };
