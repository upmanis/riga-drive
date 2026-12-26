import { ease } from './human/curve';
import { PATROL, enlist, follow, level, together, watch } from './game/patrol';
import { breathe } from './human/breath';
import type { Bearing } from './human/afoot';
import { UP, begin, rising } from './human/rise';
import { BESIDE, echo, mannerOf, unstep, type Manner } from './human/manner';
import { gather, hobble, turn } from './human/stroll';
import { RIBS, alarm, backwards, fright, startle, yields } from './human/alarm';
import { ACHES, ache, brace, limits } from './human/brace';
import type { Car } from './car'; import type { Place3 } from './focus'; import type { Vehicle } from './traffic'; import type { Act } from './body'; import type { World } from './world'; import type { Corner, Stretch } from './streets'; import { BloodMap } from './blood'; import { DROPS, FOLK, LOOK, OFFICERS, OWN, PULLED, STAINS, WOUNDS, type PeopleView } from './people'; import { clamp, mix, type V3 } from './math'; import { FLESH } from './impact'; import { Steps } from './human/steps'; import { PLAYER, coloursOf, type Outfit } from './outfit'; import { dress } from './wardrobe'; import { BAG } from './human/extras'; import { LOOSE, MINE } from './human/motion';
import { ANL, ANR, BONES, CIVIL, GUARD, POLICEMAN, POLICEWOMAN, ELL, ELR, HAL, HAR, HEAD, HIL, HIR, JOINTS, KNL, KNR, LOOKS, ME, REST, SHL, SHR, TOP, UMB, act, bones, figure, loosen, mend, pose, raise, stride, type Gait } from './body';
import type { Shed } from './cycle/box';
import { carry, type Tilt } from './cycle/rider';
import { attend, beside, converse, meet, oppose, own as habitOf, stare } from './human/company';
import { EYES, gaze } from './human/gaze';
import { Idle } from './human/idle';
const WALK = 0, WAIT = 1, FLEE = 2, DOWN = 3, RISE = 4, NOWHERE: Corner = { x: 0, z: 0, out: [] }, NONE: Stretch = { a: NOWHERE, b: NOWHERE, half: 0, cross: false, busy: 0 }, REACH = 115 /* metres around the player that are filled with people */, G = 9.81, STEP = 1 / 120;
/** how well people dodge: seconds ahead at which they notice the car, and how fast they run (m/s, plus their pace). Lower = easier to run over */
const NOTICE = 1.1, DASH = 2.9;
/** somebody new on the pavement who has done nothing yet */
const FRESH = {
  guise: null, state: WALK, since: 0, v: 0, crouch: 0, limp: 0, dead: false, hurt: 0, bleeding: 0, asleep: false, calm: 0, pool: 0, wounds: 0, bump: 0,
  hitAt: -9, markAt: -9, smear: 1, seen: 0, stuck: 0, fresh: true, turn: 0, spin: 0, surge: 0, bank: 0, fists: 0, umbrella: false, puff: 0, mate: null, comes: false,
};
/** m, within which people should not look the same */ const ALIKE = 25;
/** as near as this one sees whether a foot slides, m */ const TREAD = 26;
/** a courier's drop from the saddle hurts no more than this: the blow, wheels or the way he slides may, see rolling.ts */ const OFF_BIKE = 2.9;
/** builds that are seen at the wheel */ const DRIVERS = LOOKS.flatMap((l, k) => k < CIVIL && !l.walks ? [k] : []);
/** the furthest a joint of somebody thrown out of a car moves in one step, m */ const SNAP = .05;

// ---------- the falling body: 13 weighted joints held together by sticks ----------
const KG = [5, 14, 14, 2.5, 2.5, 1.5, 1.5, 10, 10, 5, 5, 3, 3, .3, .3], INV = KG.map(m => 1 / m), SIZE = [.1, .1, .1, .05, .05, .045, .045, .115, .115, .065, .065, .06, .06, .03, .03];
/** joint, joint, stiffness */
const STICKS = [[SHL, SHR, 1], [HIL, HIR, 1], [SHL, HIL, .9], [SHR, HIR, .9], [SHL, HIR, .9], [SHR, HIL, .9], [HEAD, SHL, 1], [HEAD, SHR, 1], [SHL, ELL, 1], [SHR, ELR, 1], [ELL, HAL, 1], [ELR, HAR, 1], [HIL, KNL, 1], [HIR, KNR, 1], [KNL, ANL, 1], [KNR, ANR, 1], [UMB, TOP, 1]];
/** joints that cannot come closer than this share of their distance when standing */
const APART = [[HEAD, HIL, .86], [HEAD, HIR, .86], [HIL, ANL, .56], [HIR, ANR, .56], [SHL, HAL, .5], [SHR, HAR, .5], [SHL, KNL, .52], [SHR, KNR, .52], [KNL, KNR, .7], [ANL, ANR, .6], [ELL, SHR, .75], [ELR, SHL, .75]];
/** places on the body that can touch the car: joints, and points between them for thighs, shins and trunk */
const TOUCH: [number[], number][] = [...Array.from({ length: 13 }, (_, k): [number[], number] => [[k], SIZE[k]]), [[HIL, KNL], .085], [[HIR, KNR], .085], [[KNL, ANL], .06], [[KNR, ANR], .06], [[SHL, SHR, HIL, HIR], .13]];
const measure = (r: Float32Array) => { const d = (a: number, b: number) => Math.hypot(r[a * 3] - r[b * 3], r[a * 3 + 1] - r[b * 3 + 1], r[a * 3 + 2] - r[b * 3 + 2]); return { stick: STICKS.map(([a, b]) => d(a, b)), apart: APART.map(([a, b, k]) => d(a, b) * k) }; }, LENGTHS = REST.map(measure);

/** how far hands are closed while they do something, rad: round a wheel, a handle, a handlebar or a collar */
const GRASP: Record<Act, number> = { sit: .9, open: .8, reach: .6, pull: 1, pulled: .2, in: .3, out: .3, free: .9 };
/** how far the body reaches behind the middle of the axles */ const REAR_OF = (b: { hl: number; zc: number }) => b.hl - b.zc;

export class Person implements Gait {
  /** an officer who runs after the player, see game/squad.ts: moved by the game, but a car can hit him */ hunts = false;
  /** moved by the game itself (walker.ts, takeover.ts) and not by the crowd */ mine = false; /** what they are doing instead of walking; t runs from 0 to 1 */ act: { kind: Act; t: number; /** height of the hips on the seat */ seat?: number; /** the handle of the door they hold */ grab?: V3; /** the pose of 'free' */ row?: number[]; /** falling over with a bicycle */ tilt?: Tilt } | null = null;
  /** on a bicycle: not somebody on foot, whom drivers let across */ aboard = false;
  /** a bicycle courier, on his bicycle or without it: see cycle/couriers.ts and cycle/afoot.ts */ guise: Vehicle | null = null;
  /** the box from his back, once it came off */ box: Shed | null = null;
  x = 0; y = 0; z = 0; yaw = 0; v = 0; phase = 0; scale = 1; variant = 0; time = 0; phone = false; umbrella = false; crouch = 0; limp = 0; girth = 1; turn = 0; surge = 0; bank = 0; rain = false; way = 0; fists = 0; raised: [number, number] = [NaN, NaN]; detail = LOOSE[0].slice(); wish = LOOSE[0].slice();
  here = false; state = WALK; /** seconds in this state */ since = 0; /** the state ends after */ until = 0; edge = NONE; from = NOWHERE; to = NOWHERE; side = 0; pace = 1.3; nerve = .4; seen = 0; stuck = 0; fx = 0; fz = 0;
  J = new Float32Array(JOINTS * 3); O = new Float32Array(JOINTS * 3); /** joints when getting up began */ S = new Float32Array(JOINTS * 3); foot = new Float32Array(6); floor = new Float32Array(JOINTS); fresh = true;
  /** getting up, see human/rise.ts: from their back; from where to where; and how their feet pointed */ back = false; lay = [0, 0, 0, 0]; soles = new Float32Array(6);
  /** their own way of walking, see human/manner.ts; the pace that decides how fast they run off; the length of their steps, before unstep() */ manner: Manner | null = null; nimble = 1.3; apart = 1;
  /** what frightened them, and what hurts, see human/alarm.ts */ fright = fright(); /** the leg they spare when they limp */ lame = 1;
  /** what they do while they stand, and whom they talk to: is on the way there, is the one who speaks; see human/company.ts */ idle = new Idle(); mate: Person | null = null; comes = false; speaks = false;
  /** breathing, see human/breath.ts: how far in this breath, not begun below 0; how much air; how far out of breath */ breath = -1; air = 0; puff = 0;
  /** a police officer on foot, and the one they walk with, see game/patrol.ts */ officer = false; first: Person | null = null;
  /** how fast they turn, rad/s */ spin = 0;
  /** where the feet of somebody near stand */ steps: Steps | null = null; /** how the player carries the body */ bearing: Bearing | null = null;
  dead = false; hurt = 0; bleeding = 0; asleep = false; calm = 0; pool = 0; wounds = 0; bump = 0; hitAt = -9; markAt = -9; /** blood left for the ground while sliding */ smear = 1;
  /** thrown out of a car: this fall does not injure */ soft = false; /** still touching the car they came from, which lets them through until they are clear of it */ leaving = false; /** seconds on the ground */ rest = 0; /** which way they are swung round while falling, rad/s² */ swing = 0;
  /** the last pose, to change smoothly into the next one: which, when it began, the joints and feet as seen from the person, and where that was */ doing = ''; mixing = 9; was = new Float32Array(JOINTS * 3 + 6); spot: [number, number, number, number] = [0, 0, 0, 0];
}

/** how much of a blow by a bicycle hurts, compared with a car */ export const LIGHT = 0.45;
/** a bicycle courier, see traffic.ts */ interface Rider { x: number; z: number; yaw: number; vx: number; vz: number; tip: number; fell: number; hurt: number; pool: number; smear: number }
export class Crowd {
  folk: Person[] = Array.from({ length: FOLK }, () => new Person()); view: PeopleView; hits = 0; /** people wanted around the player */ want = 150;
  /** the city around the player was still loading after a jump: everybody appears at once when it is there */ private empty = true; private set = new Set<number>(); private blood = new BloodMap(); private speed = new Float32Array(DROPS * 3); private drop = 0; private stainAt = 0; private tyres = [0, 0, 0, 0]; private lastX = NaN; private lastZ = NaN; private spare = new Float32Array(JOINTS * 3); private life = new Float32Array(DROPS); private flying = new Float32Array(DROPS * 8); private tick = 0; private scare: [number, number, number] | null = null;
  constructor(private wld: World, private car: Car, private on = true, /** whether everything within r metres is loaded */ private ready: (x: number, z: number, r: number) => boolean = () => true, private rnd: () => number = Math.random) {
    this.focus = car; this.view = { n: 0, at: new Float32Array(FOLK * 4), variant: new Uint8Array(FOLK), bones: new Float32Array(FOLK * BONES * 12), prev: new Float32Array(FOLK * BONES * 12), looks: new Float32Array(FOLK * LOOK), drops: new Float32Array(DROPS * 8), dropN: 0, stains: new Float32Array(STAINS), blood: this.blood }; this.wear(PLAYER);
  }
  private pt(n: Corner): [number, number] { return [n.x, n.z]; }
  private pick<T>(l: T[]) { return l[Math.floor(this.rnd() * l.length)]; }

  /** where the player is, driving or on foot */ focus: Place3;
  /** the player on foot */ get me() { return this.folk[0]; }
  /** what the player has on */ outfit = PLAYER;
  /** Dresses the player, see outfit.ts. Works at any time; wounds stay. */
  wear(o: Outfit) { this.outfit = o; this.colours(); }
  private colours() { for (const [slot, colour] of coloursOf(this.outfit)) this.view.looks.set(colour, slot * 4); }
  /** Puts somebody there who is moved by the game: the player (dressed by wear) or a driver (random). They go when `here` is set to false. */
  appear(p: Person, x: number, z: number, yaw: number, y?: number, officer = false, guard = false) {
    const k = this.folk.indexOf(p), me = k === 0, r = me ? () => .5 : this.rnd /* the player must not disturb the course of chance */; Object.assign(p, { here: true, mine: true, aboard: false, guise: null, act: null, fresh: true, manner: null, state: WALK, since: 0, until: 0, edge: NONE, from: NOWHERE, to: NOWHERE, x, z, yaw, y: this.wld.groundH(x, z, y), v: 0, phase: 0, time: r() * 99, crouch: 0, limp: 0, turn: 0, surge: 0, bank: 0, phone: false, umbrella: false, fists: 0, raised: [NaN, NaN], rain: false, dead: false, hurt: 0, bleeding: 0, asleep: false, calm: 0, pool: 0, wounds: 0, bump: 0, hitAt: -9, markAt: -9, smear: 1, seen: 0, stuck: 0, soft: false, leaving: false, rest: 0, doing: '', mixing: 9, mate: null });
    if (me) { p.steps ??= new Steps(true); p.variant = ME; p.scale = 1; p.girth = 1; p.way = MINE; this.view.looks.fill(0, 0, LOOK); this.colours(); this.view.variant[0] = p.variant; return; }
    p.variant = guard ? GUARD : officer ? (r() < .3 ? POLICEWOMAN : POLICEMAN) : DRIVERS[Math.floor(r() * DRIVERS.length)];
    p.scale = LOOKS[p.variant].woman ? .91 + r() * .08 : .97 + r() * (officer ? .05 : .1); p.girth = .94 + r() ** 2 * .24; p.side = r() * 1.7 + .1; p.nimble = 1.05 + r() * .6; p.nerve = .3 + r() * .7; p.way = k % 3; p.manner = mannerOf(p); this.dress(p, k);
  }
  /** A free place for a driver; if all are taken, that of the one furthest away. */
  driver(): Person { const l = this.folk.slice(1, 1 + PULLED), far = (p: Person) => p.mine ? -1 : Math.hypot(p.x - this.focus.x, p.z - this.focus.z); return l.find(p => !p.here) ?? l.reduce((a, b) => far(b) > far(a) ? b : a); }
  /** A free place for a police officer: that of one who ran off if all are taken; none if all of them sit in cars. */
  officer(): Person | undefined {
    const l = this.folk.slice(1 + PULLED, 1 + PULLED + OFFICERS),
      far = (p: Person) => Math.hypot(p.x - this.focus.x, p.z - this.focus.z);
    return l.find(p => !p.here) ?? l.filter(p => !p.mine).sort((a, b) => far(b) - far(a))[0];
  }
  /** Somebody the game has moved so far runs off about in this direction, wherever there is room to run, away from the player's car, which does not touch them until they are clear of it. */
  flee(p: Person, fx: number, fz: number) {
    const far = 25, yaw = Math.atan2(fx, fz), ways = [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2].map(a => {
      const x = Math.sin(yaw + a), z = Math.cos(yaw + a);
      return { x, z, d: this.wld.ray(p.x, p.z, x, z, far) };
    });
    const { x, z } = ways.reduce((a, b) => b.d > a.d + 1 ? b : a);
    const state = { mine: false, aboard: false, act: null, doing: '', state: FLEE, since: 0, until: 5 + this.rnd() * 4, seen: 0, leaving: true };
    Object.assign(p, state, { fx: x, fz: z, turn: 0 });
  }
  /** Lets go of a driver at this speed: they stumble, fall, get up and run away from the player, unhurt. */
  release(p: Person, vx: number, vz: number, /** people near run away from it */ scare = true) {
    if (p.fresh) this.own(p, 0); Object.assign(p, { mine: false, act: null, doing: '', state: DOWN, since: 0, asleep: false, calm: 0, rest: 0, soft: true, leaving: true, v: 0, swing: 0 }); const J = p.J, y = this.wld.groundH(p.x, p.z, p.y), l = Math.hypot(vx, vz) || 1, ux = vx / l, uz = vz / l, way = this.rnd() < .5 ? -1 : 1, w = way * (3.2 + this.rnd() * 1.6) /* they spin round as one arm is let go last */, foot = way > 0 ? ANR : ANL; p.swing = way * (26 + this.rnd() * 24);
    for (let j = 0; j < JOINTS; j++) { const o = j * 3, dx = J[o] - p.x, dz = J[o + 2] - p.z, h = (J[o + 1] - y) / p.scale, f = j === foot ? .25 : .8 + .25 * Math.min(1.4, h) /* one foot catches */; p.O[o] = J[o] - (ux * l * f + w * dz) * STEP; p.O[o + 1] = J[o + 1]; p.O[o + 2] = J[o + 2] - (uz * l * f - w * dx) * STEP; } if (scare) this.scare = [p.x, p.z, 8];
  }
  /** Throws somebody into a fall that can injure: speed, and how they turn (rad/s, along each axis). They keep their pose. */
  fling(p: Person, [vx, vy, vz]: V3, [a, b, c]: V3, scare: boolean) {
    if (p.mine) this.own(p, 0); // others have their joints already
    Object.assign(p, { mine: false, act: null, doing: '', state: DOWN, since: 0, asleep: false, calm: 0, rest: 0, soft: false, leaving: false, v: 0, swing: 0 });
    const { J, O } = p;
    const mid = [0, 1, 2].map(q => (J[SHL * 3 + q] + J[SHR * 3 + q] + J[HIL * 3 + q] + J[HIR * 3 + q]) / 4);
    for (let o = 0; o < JOINTS * 3; o += 3) {
      const [x, y, z] = mid.map((m, q) => J[o + q] - m);
      O[o] = J[o] - (vx + b * z - c * y) * STEP;
      O[o + 1] = J[o + 1] - (vy + c * x - a * z) * STEP;
      O[o + 2] = J[o + 2] - (vz + a * y - b * x) * STEP;
    }
    if (scare) this.scare = [p.x, p.z, 8];
  }
  /** The road grazes a joint that slides over it at speed v: a wound, drops and a streak, the more the faster. */
  graze(p: Person, j: number, v: number, vx: number, vz: number) {
    if (p.hurt < 3 || v < 2.5) return;
    const o = j * 3;
    const l = Math.hypot(vx, vz) || 1;
    const [x, y, z] = p.J.subarray(o, o + 3);
    this.splash(x, y, z, (vx / l) * 0.7, 0.3, (vz / l) * 0.7, Math.min(22, (v - 2) * 1.3), 0.8 + v * 0.14);
    this.mark(p, [j]);
    const far = Math.min(0.5, v * 0.03);
    this.blood.streak(x, z, x + (vx / l) * far, z + (vz / l) * far, 0.03 + Math.min(0.05, v * 0.003), Math.min(0.9, 0.35 + v * 0.03));
  }
  /** Moves somebody round, of radius r, gently out of people who stand or walk: for the player on foot. */
  clear(x: number, z: number, r: number, y?: number): [number, number] { let ax = 0, az = 0; for (let k = 1; k < FOLK; k++) { const o = this.folk[k]; if (!o.here || o.mine || o.state === DOWN || y !== undefined && Math.abs(o.y - y) > 2.5) continue; const dx = x - o.x, dz = z - o.z, R = r + .23; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d = Math.hypot(dx, dz); if (d >= R || d < 1e-5) continue; const f = (R - d) * .3 / d; ax += dx * f; az += dz * f; } const l = Math.hypot(ax, az), f = l > .04 ? .04 / l : 1; return [x + ax * f, z + az * f]; }
  /** Somebody put here since the last picture has no joints yet: now they do. */
  posed(p: Person) {
    if (p.fresh) this.own(p, 0);
  }
  /** The pose of somebody the game moves. A new one takes over within .12 s, seen from the person, so that nothing jumps. */
  private own(p: Person, dt: number) {
    raise(p, dt);
    if (!p.act) attend(p, dt, false, true);
    p.fists += ((p.act ? GRASP[p.act.kind] : p.v > 2.2 ? .7 : .22) - p.fists) * Math.min(1, dt * 9);
    const J = p.J, F = p.foot, A = p.act, kind = A?.kind ?? 'walk', B = p.was, n = JOINTS * 3; if (kind !== p.doing) { if (p.doing && !p.fresh) { const [x, y, z, yaw] = p.spot, C = Math.cos(yaw), S = Math.sin(yaw); for (let o = 0; o < n + 6; o += 3) { const foot = o >= n, a = foot ? F[o - n] : J[o] - x, b = foot ? F[o - n + 2] : J[o + 2] - z; B[o] = a * C - b * S; B[o + 1] = foot ? F[o - n + 1] : J[o + 1] - y; B[o + 2] = a * S + b * C; } p.mixing = 0; } p.doing = kind; }
    if (A) { let grab = A.grab; if (kind === 'pull' || kind === 'reach') { const far = (o: Person) => Math.hypot(o.x - p.x, o.z - p.z), held = this.folk.slice(1, OWN).filter(o => o.here && o.mine && !o.guise && o.act && !o.fresh && far(o) < 1.6), d = held.sort((a, b) => far(a) - far(b))[0]?.J; if (d) grab = [0, 1, 2].map(j => (d[SHL * 3 + j] + d[SHR * 3 + j]) / 2) as V3; /* the hands hold on to the driver */ } if (A.row) { figure(p, A.row, J, F); if (A.tilt) carry(J, F, A.tilt); } else act(p, A.kind, A.t, J, F, A.seat, grab); } else pose(p, J, F);
    if (p === this.me && !A) p.bearing?.shape(p, J, p.steps, dt);
    if (p === this.me) this.tread(p, dt, !A);
    if (!A) alarm(p, dt);
    p.mixing += dt; const t = p.mixing / .12; if (t < 1) { const e = ease(t), C = Math.cos(p.yaw), S = Math.sin(p.yaw); for (let o = 0; o < n + 6; o += 3) { const a = B[o] * C + B[o + 2] * S, b = B[o + 2] * C - B[o] * S; if (o >= n) { const q = o - n; F[q] = mix(a, F[q], e); F[q + 1] = mix(B[o + 1], F[q + 1], e); F[q + 2] = mix(b, F[q + 2], e); } else { J[o] = mix(p.x + a, J[o], e); J[o + 1] = mix(p.y + B[o + 1], J[o + 1], e); J[o + 2] = mix(p.z + b, J[o + 2], e); } } mend(J, p.variant, p.scale); }
    p.spot[0] = p.x; p.spot[1] = p.y; p.spot[2] = p.z; p.spot[3] = p.yaw;
  }
  /** Right after pose(): the feet stay where they stand and follow kerbs. Too far away to be seen it is left out. */
  private tread(p: Person, dt: number, walks = Math.hypot(p.x - this.focus.x, p.z - this.focus.z) < TREAD) {
    if (!walks && !p.steps) return;
    p.steps ??= new Steps();
    if (!walks || p.fresh) p.steps.reset();
    if (walks) p.steps.hold(p, p.J, p.foot, dt, (x, z) => this.wld.groundH(x, z, p.y));
  }
  // ---------- coming and going ----------
  private place(p: Person, k: number, want: number, first: boolean, eye: V3, look: V3) {
    const me = this.focus; for (let n = 0; n < 24; n++) { const a = this.rnd() * 6.283, r = first ? 7 + this.rnd() ** .7 * (REACH - 10) : 35 + this.rnd() * (REACH - 40), l = this.wld.streets.near(me.x + Math.sin(a) * r, me.z + Math.cos(a) * r); if (!l) continue; const E = this.pick(l); if (E.cross || this.rnd() > [.4, .75, 1][E.busy]) continue;
      const A = this.pt(E.a), B = this.pt(E.b), t = this.rnd(), x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz); if (Math.hypot(x - me.x, z - me.z) < 6 || Math.hypot(x - me.x, z - me.z) > REACH || !this.wld.here(x, z)) continue;
      if (!first && d < 100 && (dx * look[0] + dz * look[2]) / d > .5 && this.wld.ray(eye[0], eye[2], dx / d, dz / d, d) > d - 1) continue; // never where the player would see it happen
      // Reserve 70% of the slots for streets, so retries cannot fill a bridge to city density.
      const limit = this.wld.spans(x, z) ? Math.round(want * .3) : want;
      if (k - OWN >= limit) continue;
      if (this.folk.some(o => o.here && o !== p && Math.hypot(o.x - x, o.z - z) < 1.1)) continue;
      Object.assign(p, { here: true, guise: null, state: WALK, since: 0, until: 8 + this.rnd() * 60, edge: E, v: 0, crouch: 0, limp: 0, dead: false, hurt: 0, bleeding: 0, asleep: false, calm: 0, pool: 0, wounds: 0, bump: 0, hitAt: -9, markAt: -9, smear: 1, seen: 0, stuck: 0, fresh: true, mate: null, comes: false, time: this.rnd() * 99, phase: this.rnd() }); [p.from, p.to] = this.rnd() < .5 ? [E.a, E.b] : [E.b, E.a]; p.side = this.rnd() ** 1.3 * 1.7 + .1; p.nimble = 1.05 + this.rnd() * .6; p.nerve = .3 + this.rnd() * .7; p.officer = false; p.first = null; p.variant = this.build(p, x, z); p.scale = LOOKS[p.variant].woman ? .91 + this.rnd() * .08 : .97 + this.rnd() * .1; p.girth = .94 + this.rnd() ** 2 * .24; p.turn = p.spin = p.surge = p.bank = 0; p.phone = this.rnd() < .16; p.way = Math.floor(this.rnd() * 3); p.raised = [NaN, NaN]; p.fists = 0; p.rain = this.rnd() < .65; p.umbrella = false;
      const T = this.pt(p.to), F = this.pt(p.from), L = Math.hypot(T[0] - F[0], T[1] - F[1]) || 1, ux = (T[0] - F[0]) / L, uz = (T[1] - F[1]) / L, off = Math.min(E.half, p.side); p.x = x - uz * off; p.z = z + ux * off; p.yaw = Math.atan2(ux, uz); p.y = this.wld.groundH(p.x, p.z); p.manner = mannerOf(p); this.dress(p, k);
      return limit;
    }
    p.here = false;
    return 0;
  }
  /** Makes an officer of p, the first of two, and puts the other one beside them if that place is free. */
  private patrol(p: Person, k: number, i: number, want: number) {
    enlist(p, this.rnd, null);
    this.dress(p, k);
    const o = this.folk[k + 1];
    // the one they had before stayed behind somewhere
    if (o.here) o.first = null;
    if (o.here || i + 1 >= want) return;
    Object.assign(o, { ...FRESH, here: true, time: this.rnd() * 99, phase: this.rnd(), way: 0, raised: [NaN, NaN] });
    enlist(o, this.rnd, p);
    this.dress(o, k + 1);
  }
  /** Here and there somebody new stands with somebody else: in the next place, if that is free. */
  private company(p: Person, k: number, i: number, want: number) {
    const o = this.folk[k + 1],
      free = (x: number, z: number) => Math.hypot(...this.wld.solid(x, z, x, z, .27, undefined, p.y).map((q, n) => q - [x, z][n])) < .01 && this.wld.field(0, x, z) < -.5;
    if (!o || o.here || i + 1 >= want || p.edge.busy > 2 || habitOf(p, 6.1) > .13) return;
    if (!oppose(p, o, free)) return;
    const variant = this.build(o, o.x, o.z), woman = LOOKS[variant].woman;
    Object.assign(o, { here: true, guise: null, officer: false, first: null, variant, scale: woman ? .91 + this.rnd() * .08 : .97 + this.rnd() * .1 });
    Object.assign(o, { ...FRESH, state: p.state, mate: p, time: this.rnd() * 99, phase: this.rnd(), way: k % 3, girth: .94 + this.rnd() ** 2 * .24, raised: [NaN, NaN] });
    this.dress(o, k + 1);
  }
  /** Colours of one person, see wardrobe.ts. */
  private dress(p: Person, k: number) {
    const o = k * LOOK;
    dress(p.variant, this.rnd, this.view.looks, o);
    if (p.mine) this.view.looks[o + BAG * 4 + 3] = 0; // no bag on the back of a driver
    this.view.looks.fill(0, o + WOUNDS, o + LOOK);
    this.view.variant[k] = p.variant;
  }

  // ---------- once per picture ----------
  /** puts those who sit in cars where these are now, see crew.ts */ before: () => void = () => {};
  /** `hour` and `rain` (0 to 1) decide how many people are out and whether they carry umbrellas. */
  frame(dt: number, eye: V3, at: V3, hour: number, rain: number) {
    this.before();
    const me = this.focus, V = this.view, l = Math.hypot(at[0] - eye[0], at[2] - eye[2]) || 1, look: V3 = [(at[0] - eye[0]) / l, 0, (at[2] - eye[2]) / l], moved = !(Math.hypot(me.x - this.lastX, me.z - this.lastZ) < 25), whole = (this.empty ||= moved) && this.ready(me.x, me.z, REACH), jump = this.empty; if (whole) this.empty = false; this.lastX = me.x; this.lastZ = me.z; this.blood.follow(me.x, me.z); this.tick++;
    const day = hour >= 9 && hour < 20 ? 1 : hour >= 20 ? mix(1, .3, (hour - 20) / 4) : hour < 5 ? .15 : mix(.15, 1, (hour - 5) / 4), want = this.on ? Math.round(this.want * day * mix(1, .7, rain)) : 0; let n = 0; V.prev.set(V.bones); let quota = !jump ? 3 : whole ? FOLK : 0;
    if (!this.car.on) this.tyres.fill(0);
    this.folk.forEach((p, k) => { const o = k * 4, i = k - OWN, wanted = i >= 0 && i < want; if (p.here && !p.mine) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (jump ? d > REACH : d > REACH + 14 || !wanted && d > 60 && !this.sees(p, eye, look)) p.here = false; }
      if (!p.here && wanted && quota > 0 && !(i < PATROL && i % 2)) {
        quota--;
        const limit = this.place(p, k, want, jump, eye, look);
        if (p.here && i < PATROL) this.patrol(p, k, i, limit);
        else if (p.here) this.company(p, k, i, limit);
      }
      V.at[o + 3] = +p.here; if (!p.here) return; n = k + 1;
      p.time += dt; p.since += dt; if (p.mine) this.own(p, dt); else if (p.state <= FLEE) this.walk(p, dt, rain); else if (p.state === RISE) this.rise(p, dt); else { loosen(p); this.lie(p, i < 0 ? k + FOLK : i, dt); }
      if (p.state !== DOWN) { V.at[o] = p.x; V.at[o + 1] = p.y + .9; V.at[o + 2] = p.z; } else { V.at[o] = p.x; V.at[o + 1] = (p.J[HIL * 3 + 1] + p.J[SHL * 3 + 1]) / 2; V.at[o + 2] = p.z; }
      gaze(p.scale * 90 + k * .37, p.time, p.dead || p.asleep, V.looks, k * LOOK + EYES); stare(p, V.looks, k * LOOK + EYES);
      breathe(p, dt); if (p.state !== DOWN || !p.asleep || !p.dead || p.fresh) bones(p, p.J, V.bones, k * BONES * 12, p.state === DOWN ? undefined : p.foot, p.fresh ? 1 : dt); if (p.fresh) { V.prev.set(V.bones.subarray(k * BONES * 12, (k + 1) * BONES * 12), k * BONES * 12); p.fresh = false; } }); V.n = n; this.scare = null; this.riders().forEach((c, k) => this.bleed(c, k, dt)); this.fly(dt);
  }
  private sees(p: Person, eye: V3, look: V3) { return (p.x - eye[0]) * look[0] + (p.z - eye[2]) * look[2] > -2; }
  /** Is the car about to come through here? */
  /** couriers on the streets, who can bleed too */ riders: () => Rider[] = () => [];
  /** the other cars: people let them pass and walk round them */ others: () => { x: number; y?: number; z: number; vx: number; vz: number; yaw: number; hw: number; hl: number; zc: number }[] = () => [];
  /** a tram that wants to pass where somebody is, see `wants` in trams.ts */ tram: (x: number, y: number, z: number) => { nx: number; nz: number; off: number } | null = () => null;
  private danger(x: number, y: number, z: number, wide: number, ahead: number, c: { x: number; y?: number; z: number; vx: number; vz: number } = this.car) { if (c === this.car && !this.car.on || Math.abs((c.y ?? y) - y) > 2.5) return false; const s = Math.hypot(c.vx, c.vz); if (s < 2) return false; const dx = x - c.x, dz = z - c.z, along = (dx * c.vx + dz * c.vz) / s, off = Math.abs(dx * c.vz - dz * c.vx) / s; return along > -1 && along < s * ahead + 3 && off < wide + along * .05; }
  private enter(p: Person, node: Corner) { // the next stretch, seldom straight back
    const l = node.out, w = l.map(e => e === p.edge ? .02 : .3 + e.busy * .35); let r = this.rnd() * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (r -= w[k]) > 0) k++; const e = l[k] ?? p.edge; p.edge = e; p.from = node; p.to = e.a === node ? e.b : e.a; if (e.cross) { p.until = p.since + 14; }
  }
  private walk(p: Person, dt: number, rain: number) {
    const c = this.car, W = this.wld, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), cs = c.on ? Math.hypot(c.vx, c.vz) : 0;
    // fright: a car coming straight at them, or someone run over close by
    if (d < 45 && cs > 3 && this.danger(p.x, p.y, p.z, 1.9 + (c.body.hw - .85), NOTICE)) p.seen += dt; else p.seen = Math.max(0, p.seen - dt * .5); const sc = this.scare;
    if (cs > 0 && p.seen > p.nerve + (p.phone ? .35 : 0) && !(p.state === FLEE && p.since < .5)) { const s = Math.sign(dx * c.vz - dz * c.vx) || 1, ax = c.vx / cs, az = c.vz / cs; p.fx = s * az + ax * .25; p.fz = -s * ax + az * .25; p.state = FLEE; p.since = 0; p.until = 1 + this.rnd() * 1.4; p.phone = false; startle(p, c.x, c.z, false); } else if (sc && !p.officer && Math.hypot(p.x - sc[0], p.z - sc[1]) < sc[2]) { const ex = p.x - sc[0], ez = p.z - sc[1], q = Math.hypot(ex, ez) || 1; p.fx = ex / q; p.fz = ez / q; p.state = FLEE; p.since = -this.rnd() * .5; p.until = 4 + this.rnd() * 5; p.phone = false; startle(p, sc[0], sc[1], !this.danger(p.x, p.y, p.z, 4, 2.5)); }
    if (p.seen > 0) [p.fright.x, p.fright.z] = [c.x, c.z];
    let tx = 0, tz = 0, want = p.pace;
    if (p.state === FLEE) { tx = p.fx; tz = p.fz; want = p.since < 0 ? 0 : p.limp > .2 ? 1.75 - p.limp * .6 : DASH + p.nimble * .8; if (p.since > p.until) { p.state = WALK; p.since = 0; p.until = 20 + this.rnd() * 40; this.join(p); if (p.edge === NONE) { p.state = FLEE; p.until = 3; } /* a driver, and no path near: on they run */ } }
    else { const pair = together(p); if (pair) { follow(p); beside(p); } let E = p.edge, F = this.pt(p.from), T = this.pt(p.to); let L = Math.hypot(T[0] - F[0], T[1] - F[1]) || 1, ux = (T[0] - F[0]) / L, uz = (T[1] - F[1]) / L, s = (p.x - F[0]) * ux + (p.z - F[1]) * uz;
      for (let k = 0; k < 3 && s > L - .8 && !pair; k++) { this.enter(p, p.to); E = p.edge; F = this.pt(p.from); T = this.pt(p.to); L = Math.hypot(T[0] - F[0], T[1] - F[1]) || 1; ux = (T[0] - F[0]) / L; uz = (T[1] - F[1]) / L; s = (p.x - F[0]) * ux + (p.z - F[1]) * uz; }
      const off = Math.min(E.half, p.side), g = Math.min(L, Math.max(0, s) + 1.7), gx = F[0] + ux * g - uz * off, gz = F[1] + uz * g + ux * off, q = Math.hypot(gx - p.x, gz - p.z) || 1; tx = (gx - p.x) / q; tz = (gz - p.z) / q;
      const kerb = E.cross && s < 1 && W.field(0, p.x, p.z) < .2; if (kerb && cs > 1.5 && this.danger((F[0] + T[0]) / 2, p.y, (F[1] + T[1]) / 2, 2.5 + L / 2, L / p.pace * .75 + 1) || kerb && this.others().some(o => Math.hypot(o.vx, o.vz) > 3 && this.danger((F[0] + T[0]) / 2, p.y, (F[1] + T[1]) / 2, 2.5 + L / 2, 1.6, o))) want = 0; // let the car pass first
      if (E.cross) want *= 1.12; else if (p.state === WALK && p.since > p.until && E.busy < 3 && W.field(0, p.x, p.z) < -.5) { p.state = WAIT; p.since = 0; p.until = 3 + this.rnd() * 14; meet(p, this.folk); } if (p.state === WAIT) { want = 0; if (p.since > p.until) { p.state = WALK; p.since = 0; p.until = 15 + this.rnd() * 60; } } p.limp = Math.max(0, p.limp - dt * .01); if (pair) { const a = p.first!; want = level(p, (a.x - p.x) * ux + (a.z - p.z) * uz); } const other = converse(p, dt, ux, uz); if (other && !pair) [tx, tz, want] = other; want *= 1 - p.limp * .45; }
    // keep clear of others, posts and walls
    let sx = 0, sz = 0, off = 0; for (const o of this.folk) { if (!o.here || o === p || Math.abs(o.y - p.y) > 2.5) continue; const ex = p.x - o.x, ez = p.z - o.z, q2 = ex * ex + ez * ez; if (q2 < BESIDE * BESIDE && !off) off = echo(p, o); if (q2 > 1.7 || q2 < 1e-6) continue; const q = Math.sqrt(q2), f = (o === p.first || p === o.first ? Math.max(0, .6 - q) : 1.3 - q) / 1.3; sx += (ex / q + tz * .7) * f; sz += (ez / q - tx * .7) * f; } if (p.state !== WAIT || Math.hypot(sx, sz) > .5) { tx += sx * .9; tz += sz * .9; }
    const mine = { b: { yaw: c.yaw, ...c.body }, dx, dz, d, cs }; for (const { b, dx, dz, d, cs } of [...(c.on && Math.abs(c.y - p.y) < 2.5 ? [mine] : []), ...this.others().filter(b => Math.abs((b.y ?? p.y) - p.y) < 2.5 && Math.abs(p.x - b.x) < 5 && Math.abs(p.z - b.z) < 5).map(b => ({ b, dx: p.x - b.x, dz: p.z - b.z, d: Math.hypot(p.x - b.x, p.z - b.z), cs: Math.hypot(b.vx, b.vz) / 3 }))]) if (d < 5 && cs < 3) { const s = Math.sin(b.yaw), k = Math.cos(b.yaw), lx = dx * k - dz * s, lz = dx * s + dz * k - b.zc, qx = Math.max(0, Math.abs(lx) - b.hw), qz = Math.max(0, Math.abs(lz) - b.hl), q = Math.hypot(qx, qz); if (q < .7) { const ax = qx > qz ? Math.sign(lx) : 0, az = qx > qz ? 0 : Math.sign(lz), f = (.7 - q) * 2.5; const nx = ax * k + az * s, nz = -ax * s + az * k, into = tx * nx + tz * nz;
        if (into < 0) { const way = Math.sign(tz * nx - tx * nz + .6 * (Math.cos(p.yaw) * nx - Math.sin(p.yaw) * nz)) || 1; tx += -into * nx - nz * way * .8; tz += -into * nz + nx * way * .8; } /* it stands right in their way: along it, or both would wait for each other */
        tx += nx * f; tz += nz * f; } } // round a standing car
    // a tram wants to pass: off the track, and not onto it. On the street they only hurry, because cars wait for them there
    const tram = p.state === FLEE ? null : this.tram(p.x, p.y, p.z);
    if (tram && p.edge.cross) { if (want > 0) want = Math.max(want, 1.9); }
    else if (tram && tram.off < 2) { if (p.state === WAIT) { p.state = WALK; p.since = 0; p.until = 15 + this.rnd() * 60; } want = Math.max(p.pace, 1.5); const on = tram.off < .7 && tx * tram.nx + tz * tram.nz < -.3 ? -1 : 1; /* nearly across: on to the other side */ tx = tx * .3 + tram.nx * on * 2; tz = tz * .3 + tram.nz * on * 2; }
    else if (tram && tx * tram.nx + tz * tram.nz < 0) want = 0;
    const moving = Math.hypot(tx, tz), runs = p.state === FLEE && p.limp <= .2; if (want > 0 && moving > .01) { const y = Math.atan2(tx, tz); want *= Math.max(runs ? .35 : .15, Math.cos(turn(p, y, dt, runs))); }
    unstep(p, off, dt); const way = yields(p) ? -1 : 1;
    if (way < 0) want = backwards(p);
    gather(p, want, dt, runs, d < 12 && cs > 2 || p.edge.cross);
    let x = p.x + Math.sin(p.yaw) * p.v * dt * way, z = p.z + Math.cos(p.yaw) * p.v * dt * way; if (p.v > 0) { [x, z] = this.wld.solid(x, z, p.x, p.z, .27, undefined, p.y); if (W.field(2, x, z, p.y) > -.6 || !W.here(x, z)) { x = p.x; z = p.z; p.fx = -p.fx; p.fz = -p.fz; p.yaw += 2; } }
    const went = Math.hypot(x - p.x, z - p.z); p.stuck = want > .5 && went < p.v * dt * .3 ? p.stuck + dt : Math.max(0, p.stuck - dt); if (p.stuck > 2.5) { p.stuck = 0; if (p.state === FLEE) p.since = p.until; else { [p.from, p.to] = [p.to, p.from]; p.side = this.rnd() * 1.5; } } p.x = x; p.z = z; const h = W.groundH(x, z, p.y); p.y += (h - p.y) * Math.min(1, dt * 12); p.phase = (p.phase + 1 + way * went / stride(p) * hobble(p)) % 1; p.umbrella = p.rain && rain > p.nerve * .9 /* not all at the same moment */ && p.state !== FLEE; { const t = p.time, glance = p.officer && p.state !== FLEE ? watch(p) : p.phone || p.state === FLEE ? 0 : Math.sin(t * .43 + p.scale * 90) * Math.abs(Math.sin(t * .19)) * (p.state === WAIT ? .95 : .55); if (p.v >= .02 || p.state === FLEE) p.turn += (glance - p.turn) * Math.min(1, dt * 4); } attend(p, dt, p.state === WALK, false); raise(p, dt); p.fists += ((p.state === FLEE ? .8 : 0) - p.fists) * Math.min(1, dt * 5); pose(p, p.J, p.foot); this.tread(p, dt);
    alarm(p, dt);
  }
  /** back to the nearest path */
  private join(p: Person) { let best = 1e9, E = p.edge; for (let r = 1; r < 5 && best > 1e8; r += 1) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const k of this.wld.streets.near(p.x, p.z, i, j) ?? []) { const A = this.pt(k.a), B = this.pt(k.b), L2 = (B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2 || 1, t = clamp(((p.x - A[0]) * (B[0] - A[0]) + (p.z - A[1]) * (B[1] - A[1])) / L2, 0, 1), d = Math.hypot(A[0] + (B[0] - A[0]) * t - p.x, A[1] + (B[1] - A[1]) * t - p.z) + (k.cross ? 6 : 0); if (d < best) { best = d; E = k; } } p.edge = E; [p.from, p.to] = this.rnd() < .5 ? [E.a, E.b] : [E.b, E.a]; }

  // ---------- 120 times a second ----------
  step() {
    const c = this.car, awake = Math.max(14, (REAR_OF(c.body) + 1.39) ** 2) /* a longer car reaches further */, BODY = c.body, s = Math.sin(c.yaw), k = Math.cos(c.yaw); for (const p of this.folk) { if (!p.here) continue; p.bump -= STEP; const dx = p.x - c.x, dz = p.z - c.z, d2 = dx * dx + dz * dz + (Math.abs(p.y - c.y) > 2.5 ? 1e4 : 0) /* on the bridge above */; if (p.state === DOWN) { if (c.on && p.asleep && d2 < awake && Math.abs(c.speed) > .3) { p.asleep = false; p.calm = 0; p.O.set(p.J); } if (!p.asleep) this.fall(p); continue; } if (!c.on || p.mine && !p.hunts || d2 > Math.max(16, (REAR_OF(BODY) + 1.7) ** 2)) continue;
      const lx = dx * k - dz * s, lz = dx * s + dz * k - BODY.zc, qx = clamp(lx, -BODY.hw, BODY.hw), qz = clamp(lz, -BODY.hl, BODY.hl), ex = lx - qx, ez = lz - qz, e = Math.hypot(ex, ez), R = .25;
      if (c.above.aloft && c.above.low(qx, qz + BODY.zc) > p.y + 1.75) continue; // it flies over his head
      if (p.leaving) { if (e > R + .05) p.leaving = false; continue; } if (e >= R) continue;
      let nx = 0, nz = 0, pen = 0; if (e > 1e-4) { nx = ex / e; nz = ez / e; pen = R - e; } else { const a = BODY.hw - Math.abs(lx), b = BODY.hl - Math.abs(lz); if (a < b) { nx = Math.sign(lx) || 1; pen = a + R; } else { nz = Math.sign(lz) || 1; pen = b + R; } } const wx = nx * k + nz * s, wz = -nx * s + nz * k, vx = c.vx + c.w * dz, vz = c.vz - c.w * dx, v = vx * wx + vz * wz;
      if (v > 1.7) this.knock(p); else { p.x += wx * pen; p.z += wz * pen; } }
    this.wheels();
  }
  /** From walking to falling: the joints keep their places and the speed of the walk. */
  private knock(p: Person) { if (p.state === DOWN) return;
    if (p.hunts) Object.assign(p, { hunts: false, mine: false, act: null, doing: '' });
    p.phone = false; const vx = Math.sin(p.yaw) * p.v * STEP, vz = Math.cos(p.yaw) * p.v * STEP; if (p.state === RISE) p.limp = 1; p.soft = false; p.state = DOWN; p.since = 0; p.asleep = false; p.calm = 0; for (let j = 0; j < JOINTS; j++) { const o = j * 3; p.O[o] = p.J[o] - vx; p.O[o + 1] = p.J[o + 1]; p.O[o + 2] = p.J[o + 2] - vz; } this.hits++; const f = Math.hypot(this.car.vx, this.car.vz); this.scare = [p.x, p.z, f > 5 ? 12 : 6]; }
  private fall(p: Person) {
    const { body: BODY, profile: { hull: HULL, tops: { roof: ROOF } } } = this.car, FRONT = BODY.hl + BODY.zc, REAR = BODY.hl - BODY.zc, TALL = Math.max(1.36, ROOF - .02);
    const J = p.J, O = p.O, W = this.wld, c = this.car, sc = p.scale, LN = LENGTHS[p.variant], hx = (J[HIL * 3] + J[SHR * 3]) / 2, hz = (J[HIL * 3 + 2] + J[SHR * 3 + 2]) / 2, last = this.spare; last.set(J);
    // move on by the speed from the last step; the joints rub, so that nobody flails like a rope
    for (const [a, b] of STICKS) { const i = a * 3, j = b * 3; for (let q = 0; q < 3; q++) { const r = (J[i + q] - O[i + q]) - (J[j + q] - O[j + q]), w = r * .012 / (INV[a] + INV[b]); O[i + q] += w * INV[a]; O[j + q] -= w * INV[b]; } }
    const weak = p.soft && p.since < .5 ? mix(.3, 1, p.since / .5) : 0; /* thrown out, they try to stay on their feet at first */
    if (weak) for (const [a, b] of [[SHL, SHR], [HIL, HIR]]) { const i = a * 3, j = b * 3, ux = J[SHL * 3] - J[HIL * 3], uy = J[SHL * 3 + 1] - J[HIL * 3 + 1], uz = J[SHL * 3 + 2] - J[HIL * 3 + 2], x = J[i] - J[j], y = J[i + 1] - J[j + 1], z = J[i + 2] - J[j + 2], f = p.swing * STEP * STEP; /* round the trunk, so that they land on the side or the back */ [y * uz - z * uy, z * ux - x * uz, x * uy - y * ux].forEach((q, n) => { O[i + n] += q * f; O[j + n] -= q * f; }); }
    /** couriers and the player are moved by rolling.ts, too */ const alone = !p.guise && p !== this.me;
    if (alone) brace(p, STEP, W.groundH(hx, hz, J[1] + .5), KG);
    let fast = 0; for (let j = 0; j < JOINTS; j++) { const o = j * 3, air = j >= UMB ? .985 : .9996; let vx = (J[o] - O[o]) * air, vy = (J[o + 1] - O[o + 1]) * air - (weak ? G * weak : G) * STEP * STEP, vz = (J[o + 2] - O[o + 2]) * air; const l = Math.hypot(vx, vy, vz), top = 45 * STEP; if (l > top) { vx *= top / l; vy *= top / l; vz *= top / l; } O[o] = J[o]; O[o + 1] = J[o + 1]; O[o + 2] = J[o + 2]; J[o] += vx; J[o + 1] += vy; J[o + 2] += vz; if (j < UMB) fast = Math.max(fast, l); p.floor[j] = W.groundH(J[o], J[o + 2], J[o + 1] + .5) + SIZE[j] * sc; }
    this.set.clear(); const walls = W.near(W.segGrid, hx, hz, 1.8, this.set, J[1]), posts = W.near(W.cirGrid, hx, hz, 1.6, new Set(), J[1]); const s = Math.sin(c.yaw), k = Math.cos(c.yaw), near = c.on && Math.hypot(hx - c.x, hz - c.z) < REAR + 2.156; if (p.leaving && c.on && (!near || !this.inside(p))) p.leaving = false; const close = near && !p.leaving; let jx = 0, jz = 0, jw = 0, hard = 0, hardSide = 0, land = 0;
    const down = J[HEAD * 3 + 1] - W.groundH(hx, hz, J[1] + .5) < 1;
    for (let it = 0; it < 8; it++) {
      for (let n = 0; n < STICKS.length; n++) { const [a, b, st] = STICKS[n], i = a * 3, j = b * 3, x = J[j] - J[i], y = J[j + 1] - J[i + 1], z = J[j + 2] - J[i + 2], d = Math.hypot(x, y, z) || 1e-6, f = (d - LN.stick[n] * sc) / d * st / (INV[a] + INV[b]); J[i] += x * f * INV[a]; J[i + 1] += y * f * INV[a]; J[i + 2] += z * f * INV[a]; J[j] -= x * f * INV[b]; J[j + 1] -= y * f * INV[b]; J[j + 2] -= z * f * INV[b]; }
      for (let n = 0; n < APART.length; n++) { const [a, b] = APART[n], i = a * 3, j = b * 3, x = J[j] - J[i], y = J[j + 1] - J[i + 1], z = J[j + 2] - J[i + 2], d = Math.hypot(x, y, z) || 1e-6, want = LN.apart[n] * sc; if (d >= want) continue; const f = (d - want) / d * .7 / (INV[a] + INV[b]); J[i] += x * f * INV[a]; J[i + 1] += y * f * INV[a]; J[i + 2] += z * f * INV[a]; J[j] -= x * f * INV[b]; J[j + 1] -= y * f * INV[b]; J[j + 2] -= z * f * INV[b]; }
      this.hinge(J, HIL, KNL, ANL, 1); this.hinge(J, HIR, KNR, ANR, 1); this.hinge(J, SHL, ELL, HAL, -1); this.hinge(J, SHR, ELR, HAR, -1);
      if (alone) limits(J, sc);
      // the car
      if (close) for (const [who, r0] of TOUCH) { const r = r0 * sc, w = 1 / who.length; let x = 0, y = 0, z = 0, ox = 0, oy = 0, oz = 0, inv = 0; for (const j of who) { const o = j * 3; x += J[o] * w; y += J[o + 1] * w; z += J[o + 2] * w; ox += O[o] * w; oy += O[o + 1] * w; oz += O[o + 2] * w; inv += INV[j] * w * w; } const wx = x - c.x, wz = z - c.z, lx = wx * k - wz * s, ly = y - c.y, lz = wx * s + wz * k; if (Math.abs(lx) > BODY.hw + r || lz > FRONT + r || lz < -REAR - r || ly > TALL + r || ly < .25) continue;
        const mvx = (c.vx + c.w * wz) * STEP, mvz = (c.vz - c.w * wx) * STEP, rx = x - ox - mvx, ry = y - oy, rz = z - oz - mvz, vlx = rx * k - rz * s, vlz = rx * s + rz * k; // movement against the car in this step
        for (const h of HULL) { let best = 1e9, bn: V3 = [0, 0, 0], pen = 0, out = false; for (const e of [1, -1]) { const q = h.hw + r - lx * e, score = q - Math.max(0, -vlx * e); if (q <= 0) { out = true; break; } if (score < best) { best = score; pen = q; bn = [e, 0, 0]; } } if (!out) for (const [ny, nz, d] of h.faces) { const q = d + r - (ly * ny + lz * nz); if (q <= 0) { out = true; break; } const score = q - Math.max(0, -(ry * ny + vlz * nz)); if (score < best) { best = score; pen = q; bn = [0, ny, nz]; } } if (out) continue;
          const [nx, ny, nz] = bn, vn = -(vlx * nx + ry * ny + vlz * nz) / STEP; pen = Math.min(pen, .45); if (it === 0 && vn > 2.2) { if (vn > hard) { hard = vn; hardSide = clamp(-lx / BODY.hw, -1, 1); } this.wound(p, who, c.cycle ? vn * LIGHT : vn, x, y, z, [lx - nx * r, ly - ny * r, lz - nz * r], (nx * k + nz * s), ny, (-nx * s + nz * k)); }
          let tx = vlx - nx * (vlx * nx + ry * ny + vlz * nz), ty = ry - ny * (vlx * nx + ry * ny + vlz * nz), tz = vlz - nz * (vlx * nx + ry * ny + vlz * nz); const tl = Math.hypot(tx, ty, tz), grip = tl > 1e-7 ? Math.min(1, .3 * pen / tl) : 0; tx *= -grip; ty *= -grip; tz *= -grip; const ax = nx * pen + tx, ay = ny * pen + ty, az = nz * pen + tz, gx = ax * k + az * s, gz = -ax * s + az * k; for (const j of who) { const o = j * 3, f = w * INV[j] / inv; J[o] += gx * f; J[o + 1] += ay * f; J[o + 2] += gz * f; } const P = 1 / inv / STEP; jx -= gx * P; jz -= gz * P; jw -= (wz * gx - wx * gz) * P; break; } }
      // ground, walls, posts
      for (let j = 0; j < JOINTS; j++) { const o = j * 3, h = p.floor[j]; if (J[o + 1] < h) { const pen = h - J[o + 1]; if (it === 0) { const v = (O[o + 1] - J[o + 1]) / STEP; if (j < UMB && v > 2.5) { land = Math.max(land, v * Math.min(1, KG[j] / 8)); if (v > 4 && p.hurt > 3) this.splash(J[o], h, J[o + 2], 0, 1, 0, Math.min(14, v * 1.2), 1.4); if (v > 4.5 && !p.soft) this.bruise(p, p.guise ? Math.min(v * .8, OFF_BIKE) : v * .8); } } J[o + 1] = h; const dx = J[o] - O[o], dz = J[o + 2] - O[o + 2], l = Math.hypot(dx, dz); if (l > 1e-7) { const g = Math.min(1, .72 * pen / l + (down && l < .0004 ? .3 : 0)); J[o] -= dx * g; J[o + 2] -= dz * g; } } }
      if (it % 4 === 3) for (let j = 0; j < UMB; j++) { const o = j * 3, r = SIZE[j] * sc; if (walls.size) { const [x, z] = this.wld.solid(J[o], J[o + 2], last[o], last[o + 2], r, walls); if (x !== J[o] || z !== J[o + 2]) { const vx = J[o] - last[o], vz = J[o + 2] - last[o + 2], push = Math.hypot(x - J[o], z - J[o + 2]) / STEP; if (it === 3 && push > 3.5 && !p.soft) { this.bruise(p, push); land = Math.max(land, push * .7); this.splash(x, J[o + 1], z, 0, .3, 0, Math.min(20, push * 2), 2); } J[o] = x; J[o + 2] = z; O[o] += vx * .1; O[o + 1] += (J[o + 1] - O[o + 1]) * .2; O[o + 2] += vz * .1; } } for (const i of posts) { const C = W.circles, q = i * 3, x = J[o] - C[q], z = J[o + 2] - C[q + 1], d = Math.hypot(x, z), R = r + C[q + 2]; if (d < R && d > 1e-5) { if (it === 3 && (R - d) / STEP > 4 && !p.soft) { this.bruise(p, (R - d) / STEP); land = Math.max(land, 5); } J[o] += x / d * (R - d); J[o + 2] += z / d * (R - d); } } }
    }
    /** m in this step */ let most = p.soft ? SNAP : 0;
    if (!p.soft && p !== this.me) {
      const went = [0, 1, 2].map(q => [SHL, SHR, HIL, HIR].reduce((a, j) => a + (J[j * 3 + q] - last[j * 3 + q]) / 4, 0));
      most = SNAP + 1.5 * Math.hypot(...went);
    }
    if (most) for (let o = 0; o < UMB * 3; o += 3) { const x = J[o] - last[o], y = J[o + 1] - last[o + 1], z = J[o + 2] - last[o + 2], l = Math.hypot(x, y, z), f = most / l; if (f < 1) { J[o] = last[o] + x * f; J[o + 1] = last[o + 1] + y * f; J[o + 2] = last[o + 2] + z * f; } } /* arms and legs do not lash out */
    // the car feels it too
    if (jx || jz) { const m = BODY.mass, top = 3.2, l = Math.hypot(jx, jz) / m, f = l > top ? top / l : 1; c.vx += jx / m * f; c.vz += jz / m * f; c.w = clamp(c.w + jw / BODY.iz * f, -3.5, 3.5); } if (hard > 2.2 && p.time - p.hitAt > .12) { p.hitAt = p.time; c.hits.push({ v: hard, kind: FLESH, side: hardSide }); c.hit = Math.max(c.hit, hard * .4); } else if (land > 2.5 && p.time - p.hitAt > .16) { const d = Math.hypot(hx - this.focus.x, hz - this.focus.z); p.hitAt = p.time; if (c.hits.length < 8) c.hits.push({ v: land * .55 / (1 + d * .08), kind: FLESH, side: 0 }); }
    p.x = hx; p.z = hz; if (p.hurt > 3) for (const j of [HEAD, SHL, SHR, HIL, HIR]) { const o = j * 3; if (J[o + 1] < p.floor[j] + .03) { const l = Math.hypot(J[o] - O[o], J[o + 2] - O[o + 2]) / STEP; if (l > .5 && p.smear > .32) { this.blood.spot(J[o] + Math.sin(o * 7) * .03, J[o + 2], (j === HEAD ? .06 : .085) * (.6 + .5 * p.smear), p.smear * .8); p.smear *= Math.exp(-l * STEP * .055); } } }
    if (fast / STEP < .22 && !(close && Math.abs(c.speed) > .3)) { p.calm += STEP; if (p.calm > .45) { p.asleep = true; O.set(J); } } else p.calm = 0;
  }
  /** Does any part of them still overlap the car, seen from above? */
  private inside(p: Person) { const c = this.car, B = c.body, s = Math.sin(c.yaw), k = Math.cos(c.yaw); for (let j = 0; j < UMB; j++) { const dx = p.J[j * 3] - c.x, dz = p.J[j * 3 + 2] - c.z, r = SIZE[j] * p.scale + .04; if (Math.abs(dx * k - dz * s) < B.hw + r && Math.abs(dx * s + dz * k - B.zc) < B.hl + r) return true; } return false; }
  /** knees bend one way, elbows the other */
  private hinge(J: Float32Array, a: number, b: number, c: number, dir: number) {
    const L = a === SHL || a === SHR ? SHL : HIL, i = L * 3, j = (L + 1) * 3, sx = J[i] - J[j], sy = J[i + 1] - J[j + 1], sz = J[i + 2] - J[j + 2], ux = J[SHL * 3] + J[SHR * 3] - J[HIL * 3] - J[HIR * 3], uy = J[SHL * 3 + 1] + J[SHR * 3 + 1] - J[HIL * 3 + 1] - J[HIR * 3 + 1], uz = J[SHL * 3 + 2] + J[SHR * 3 + 2] - J[HIL * 3 + 2] - J[HIR * 3 + 2]; let fx = sy * uz - sz * uy, fy = sz * ux - sx * uz, fz = sx * uy - sy * ux; // the way the trunk faces
    if (dir > 0) { const l = Math.hypot(fx, fy, fz) || 1, A = a * 3, B = b * 3, m = ((J[B] - J[A]) * fx + (J[B + 1] - J[A + 1]) * fy + (J[B + 2] - J[A + 2]) * fz) / l + .09; if (m < 0) { const e = -m * .4 / l; J[B] += fx * e; J[B + 1] += fy * e; J[B + 2] += fz * e; J[A] -= fx * e * .5; J[A + 1] -= fy * e * .5; J[A + 2] -= fz * e * .5; } } // a thigh hardly goes behind the hip
    const A = a * 3, B = b * 3, C = c * 3, dx = J[C] - J[A], dy = J[C + 1] - J[A + 1], dz = J[C + 2] - J[A + 2], q = dx * dx + dy * dy + dz * dz || 1e-6, t = (fx * dx + fy * dy + fz * dz) / q; const tx = fx - dx * t, ty = fy - dy * t, tz = fz - dz * t, tl = Math.hypot(tx, ty, tz), fl = Math.hypot(fx, fy, fz) || 1; if (tl < fl * .35) return; fx = tx / tl * dir; fy = ty / tl * dir; fz = tz / tl * dir;
    const m = ((J[B] - (J[A] + J[C]) / 2) * fx + (J[B + 1] - (J[A + 1] + J[C + 1]) / 2) * fy + (J[B + 2] - (J[A + 2] + J[C + 2]) / 2) * fz); if (m >= 0) return;
    // each moves by its weight: a light elbow that snaps round must not throw the trunk along
    const e = (-m * .525) / (INV[b] + (INV[a] + INV[c]) / 4);
    for (const [j, way] of [[b, 1], [a, -.5], [c, -.5]]) {
      const o = j * 3, d = e * way * INV[j];
      J[o] += fx * d;
      J[o + 1] += fy * d;
      J[o + 2] += fz * d;
    }
  }
  /** wheels rolling over somebody, and the tracks they leave afterwards */
  private wheels() {
    if (!this.car.on) return; const c = this.car, { tr, a: fore, b: aft } = c.profile, s = Math.sin(c.yaw), k = Math.cos(c.yaw), v = Math.abs(c.speed); if (v < .2) return; for (let n = 0; n < 4; n++) { const lx = n & 1 ? -tr : tr, lz = n < 2 ? fore : -aft, x = c.x + lx * k + lz * s, z = c.z - lx * s + lz * k;
      for (const p of this.folk) { if (!p.here || p.state !== DOWN || p.leaving || Math.abs(p.x - x) + Math.abs(p.z - z) > 2.6) continue; for (const [who, r] of TOUCH) { let px = 0, py = 0, pz = 0; for (const j of who) { px += p.J[j * 3] / who.length; py += p.J[j * 3 + 1] / who.length; pz += p.J[j * 3 + 2] / who.length; } const dx = px - x, dz = pz - z, a = dx * k - dz * s, b = dx * s + dz * k; if (Math.abs(a) > .1 + r * .6 || Math.abs(b) > .26 || py - c.y > .36 || c.springs.air && c.y - py > .25 /* it flies over them */) continue; if (!c.cycle || p.hurt > 3) this.tyres[n] = 1; if (p.asleep) { p.asleep = false; p.O.set(p.J); }
          for (const j of who) { const o = j * 3; p.J[o + 1] = Math.min(p.J[o + 1], Math.max(p.floor[j] || p.J[o + 1], p.J[o + 1] - .02)); p.O[o] = p.J[o] - c.vx * STEP * .22; p.O[o + 2] = p.J[o + 2] - c.vz * STEP * .22; /* dragged along a little, never thrown */ } if (p.bump > 0 || r < .08) continue; p.bump = .16; p.soft = false; const f = Math.min(1, .35 + v * .06); c.vy = Math.min(2.3, c.vy + 1.9 * f); c.vr += (n & 1 ? -1 : 1) * .75 * f; c.vp += (n < 2 ? -1 : 1) * .35 * f; c.vx *= .975; c.vz *= .975; if (c.cycle) { p.hurt = Math.max(p.hurt, 1); continue; } /* a bicycle only bumps over them */ this.bruise(p, 6 + v * .5); p.hurt += 4; c.hits.push({ v: 3 + v * .25, kind: FLESH, side: n & 1 ? .6 : -.6 }); this.splash(px, py, pz, -Math.sin(c.yaw) * Math.sign(c.speed) * .4, .35, -Math.cos(c.yaw) * Math.sign(c.speed) * .4, 16 + v, 2.4); this.mark(p, who); this.blood.spot(px, pz, .22, 1); } }
      const w = this.tyres[n]; if (this.blood.at(x, z) > .45) this.tyres[n] = Math.max(w, .95); if (w > .12) { const tread = .5 + .5 * Math.sin((n < 2 ? c.spin : c.spinR) * 40); this.blood.spot(x, z, .085, w * (.55 + .3 * tread)); this.tyres[n] = w * Math.exp(-v * STEP * .16); } }
  }

  // ---------- injuries and blood ----------
  private bruise(p: Person, v: number) { if (v > 6.2) p.dead = true; p.hurt = Math.max(p.hurt, v); }
  private wound(p: Person, who: number[], v: number, x: number, y: number, z: number, on: number[], nx: number, ny: number, nz: number) { p.soft = false; if (v > p.hurt) p.fright.sore = who.length > 2 ? RIBS : who[0];
    this.bruise(p, v * (who.includes(HEAD) ? 1.5 : 1)); if (v < 4.2) return; const n = Math.min(70, (v - 3) * (who.includes(HEAD) ? 6 : 3.2)), c = this.car; this.splash(x, y, z, nx + c.vx * .05, ny + .35, nz + c.vz * .05, n, 1.2 + v * .22); this.mark(p, who); if (v > 5 && c.profile.id === 'e36' /* only its paint shows them */) { const S = this.view.stains, o = this.stainAt++ % 16 * 4; S.set([on[0], on[1], on[2], Math.min(.34, .07 + v * .014)], o); } }
  /** Any of the builds, but rather none that somebody close by has already. */
  private build(p: Person, x: number, z: number) {
    const taken = (v: number) => this.folk.some(o => o.here && o !== p && o.variant === v && Math.hypot(o.x - x, o.z - z) < ALIKE);
    let v = 0;
    for (let n = 0; n < 5; n++) {
      v = Math.floor(this.rnd() * CIVIL);
      if (!taken(v)) break;
    }
    return v;
  }
  private mark(p: Person, who: number[]) { if (p.time - p.markAt < .09) return; p.markAt = p.time; const k = this.folk.indexOf(p), n = p.wounds++, R = REST[p.variant], o = k * LOOK + WOUNDS + n % 4 * 4; let x = 0, y = 0, z = 0; for (const j of who) { x += R[j * 3] / who.length; y += R[j * 3 + 1] / who.length; z += R[j * 3 + 2] / who.length; } this.view.looks.set([x + (this.rnd() - .5) * .06, y + (this.rnd() - .5) * .1, z + (this.rnd() - .3) * .1, (who.includes(HEAD) ? .075 : .085) + Math.min(.07, p.hurt * .004) + this.rnd() * .03], o); }
  /** Somebody was struck as hard as this before they were on foot. Wounds on the side that was struck, and where they fall on the road: side 1, the left one, is down. */
  injure(p: Person, v: number, down: number) {
    p.hurt = v;
    if (v < 4.2) return;
    const on = (left: number[], right: number[], side: number) => {
      p.markAt = -9;
      this.mark(p, side > 0 ? left : right);
    };
    const low = this.rnd() < .5;
    on(low ? [HIL, KNL] : [HIL], low ? [HIR, KNR] : [HIR], -down);
    if (v > 5) on([SHL], [SHR], down);
    if (v < 6.2) return;
    p.markAt = -9;
    this.mark(p, [HEAD]);
    on([ELL], [ELR], -down);
  }
  /** The player's car struck a courier: drops, a stain on the car, and people run from it, as when somebody on foot is hit. */
  struck(p: Rider, v: number, x: number, z: number, nx: number, nz: number) { this.hits++; this.scare = [p.x, p.z, v > 5 ? 12 : 6]; if (v < 4.2) return; const c = this.car, y = this.wld.groundH(x, z, c.y) + .85, s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; this.splash(x, y, z, nx + c.vx * .05, .35, nz + c.vz * .05, Math.min(70, (v - 3) * 4), 1.2 + v * .22); if (v > 5 && c.profile.id === 'e36') this.view.stains.set([dx * k - dz * s, y - c.y, dx * s + dz * k, Math.min(.34, .07 + v * .014)], this.stainAt++ % 16 * 4); }
  /** He smears the road while he slides, and bleeds where he comes to lie. */
  private bleed(p: Rider, k: number, dt: number) { if (p.hurt < 4.2 || p.tip < .8) return; const s = Math.sin(p.yaw), q = Math.cos(p.yaw), side = Math.sign(p.fell) || 1, V = Math.hypot(p.vx, p.vz), at = (up: number): [number, number] => [p.x + q * side * up + s * .06, p.z - s * side * up + q * .06];
    if (V > .5) { if (p.smear > .32) { for (const up of [1.05, 1.6]) { const [x, z] = at(up); this.blood.streak(x, z, x - p.vx * dt, z - p.vz * dt, .085 * (.6 + .5 * p.smear), p.smear * .8); } p.smear *= Math.exp(-V * dt * .11); } return; }
    if (V > .3 || p.hurt <= 5 || p.pool >= 14) return; p.pool += dt; if (this.tick % 6 !== k % 6) return; const [x, z] = at(p.hurt > 9 ? 1.6 : 1.25), R = (.1 + .42 * (1 - Math.exp(-p.pool / 5))) * Math.min(1, .5 + p.hurt * .05); for (let n = 0; n < 5; n++) { const a = n * 1.257 + k * 1.7, l = R * (.3 + .35 * Math.abs(Math.sin(k * 3.1 + n * 2.3))); this.blood.spot(x + Math.cos(a) * l, z + Math.sin(a) * l, R * .72, 1); } }
  /** Blood of a bird: n drops along a direction with speed v, and a spot of r metres on the ground. */
  spill(x: number, y: number, z: number, dx: number, dz: number, n: number, v: number, r = 0) {
    if (n) this.splash(x, y, z, dx, 0.35, dz, n, v);
    if (r) this.blood.spot(x, z, r, 1);
  }
  /** throws n drops from a place, mostly along a direction */
  private splash(x: number, y: number, z: number, dx: number, dy: number, dz: number, n: number, v: number) { for (let k = 0; k < n; k++) { const i = this.drop++ % DROPS, o = i * 8, q = v * (.25 + this.rnd() * 1.1), a = this.rnd() * 6.283, h = this.rnd() * 2 - 1, r = Math.sqrt(1 - h * h) * .75; this.flying[o] = x + (this.rnd() - .5) * .1; this.flying[o + 1] = y + (this.rnd() - .5) * .1; this.flying[o + 2] = z + (this.rnd() - .5) * .1; this.flying[o + 3] = .0035 + this.rnd() ** 4 * .017; this.speed[i * 3] = (dx + Math.cos(a) * r) * q; this.speed[i * 3 + 1] = (dy + h * .6) * q + .4; this.speed[i * 3 + 2] = (dz + Math.sin(a) * r) * q; this.life[i] = 4; } }
  private fly(dt: number) { const W = this.wld, D = this.view.drops, F = this.flying, S = this.speed; let n = 0; for (let i = 0; i < DROPS; i++) { if (this.life[i] <= 0) continue; const o = i * 8, q = i * 3, r = F[o + 3], drag = Math.exp(-dt * .012 / (r + .004)); this.life[i] -= dt; S[q] *= drag; S[q + 1] = S[q + 1] * drag - G * dt; S[q + 2] *= drag; F[o] += S[q] * dt; F[o + 1] += S[q + 1] * dt; F[o + 2] += S[q + 2] * dt; const g = W.groundH(F[o], F[o + 2], F[o + 1] + .5);
      if (F[o + 1] < g) { this.life[i] = 0; const l = r * Math.min(12, Math.hypot(S[q], S[q + 2]) * (1 + (i % 7) * .35)), h = Math.hypot(S[q], S[q + 2]) || 1, R = .022 + r * (2.4 + (i % 5) * .5); if (W.field(2, F[o], F[o + 2]) < -.3) this.blood.streak(F[o], F[o + 2], F[o] + S[q] / h * l, F[o + 2] + S[q + 2] / h * l, R, .62 + r * 20); continue; } D.set([F[o], F[o + 1], F[o + 2], r, S[q], S[q + 1], S[q + 2], 0], n++ * 8); } this.view.dropN = n; }
  /** Lying: the dead bleed out, the others get up again. */
  private lie(p: Person, k: number, dt: number) {
    if (p.asleep && p.hurt > 5 && p.pool < 14) { p.pool += dt; if (this.tick % 6 === k % 6) { const j = p.wounds > 1 ? HEAD : (k & 1 ? SHL : HIL), t = p.pool, R = (.1 + .42 * (1 - Math.exp(-t / 5))) * Math.min(1, .5 + p.hurt * .05); for (let n = 0; n < 5; n++) { const a = n * 1.257 + k * 1.7, l = R * (.3 + .35 * Math.abs(Math.sin(k * 3.1 + n * 2.3))); this.blood.spot(p.J[j * 3] + Math.cos(a) * l, p.J[j * 3 + 2] + Math.sin(a) * l, R * .72, 1); } } }
    const aches = !p.dead && !p.soft && !p.guise && p !== this.me;
    if (aches && p.asleep) ache(p, dt);
    if (p.soft) { const h = this.wld.groundH(p.x, p.z, p.y), low = Math.max(p.J[SHL * 3 + 1] + p.J[SHR * 3 + 1], p.J[HIL * 3 + 1] + p.J[HIR * 3 + 1]) / 2 - h < .42; if (low) p.rest += dt; if (p.rest < .6 && p.since < 2.2) return; } else if (p.dead || !p.asleep || p.since < 2.2 + p.hurt * .3 || aches && p.fright.held < ACHES) return; p.fright.held = 0; p.state = RISE; p.since = 0; p.idle.reset(); begin(p, (x, z, fx, fz) => this.wld.solid(x, z, fx, fz, .27, undefined, p.y), (x, z) => this.wld.groundH(x, z, p.y)); p.spin = p.surge = p.bank = 0; p.steps?.reset(); p.v = 0; p.umbrella = false; p.phone = false;
  }
  private rise(p: Person, dt: number) { const t = p.since * (p.soft ? 1.35 : 1); p.limp = p.soft ? 0 : clamp(p.hurt * .16, .2, 1);
    rising(p, t, (x, z) => this.wld.groundH(x, z, p.y));
    alarm(p, dt);
    if (t < UP) return; p.crouch = 0; p.soft = false; if (p === this.me) { p.mine = true; p.state = WALK; return; } const dx = p.x - this.focus.x, dz = p.z - this.focus.z, d = Math.hypot(dx, dz) || 1; p.fx = dx / d; p.fz = dz / d; p.state = FLEE; p.since = 0; p.until = 4 + this.rnd() * 3; p.seen = 0; }
}
