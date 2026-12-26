import type { Person } from '../crowd';
import { clamp } from '../math';
import { LOOKS } from './cast';
import { type Clip, FADE, type Idle, type Kind, clips, lasts } from './idle';
import { turn } from './stroll';
/** What people do who stand: alone they shift their weight, fold their arms, look at the watch or the telephone; two who meet talk with one another.
 *  They look about with the eyes first, then the head follows, and the shoulders last. */

const WAIT = 1;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** the same for one person, 0 to 1 */
export const own = (p: Person, k: number) => (((p.scale * 7919 + p.girth * 104729) * k) % 1 + 1) % 1;
/** chance of their own: it leaves the course of the city's alone */
function chance(p: Person) {
  const I = p.idle;
  I.seed = (((I.seed || 1 + Math.floor(own(p, 1.37) * 2e9)) % 2147483647) * 16807) % 2147483647;
  return I.seed / 2147483647;
}

/** what each does while they wait, and how readily */
const ALONE: [Kind, number][] = [['shift', 3], ['hip', 2], ['fold', 2.5], ['clasp', 2], ['watch', 1.2], ['chin', 0.7], ['hair', 0.8]],
  /** and while somebody talks to them */ HEARS: [Kind, number][] = [['shift', 1], ['nod', 2.5], ['listen', 2], ['hip', 1], ['fold', 1]],
  /** and the police, or whoever is about to go on */ BRIEF: [Kind, number][] = [['shift', 3], ['hip', 1.5]];
/** two hands do it, which an umbrella does not leave free */
const BOTH: Kind[] = ['fold', 'clasp', 'watch', 'chin', 'talk'];
/** folded arms do not fit round everybody, 1 = as modelled */ const STOUT = 1.13;

function choose(p: Person, list: [Kind, number][]): Clip | null {
  const woman = !!LOOKS[p.variant].woman,
    last = p.idle.now ?? p.idle.did.at(-2)?.clip,
    fits = ([k]: [Kind, number]) => clips(k, woman).length && k !== last?.kind && !(p.umbrella && BOTH.includes(k)) && !(k === 'fold' && p.girth > STOUT),
    can = list.filter(fits);
  let r = chance(p) * can.reduce((s, q) => s + q[1], 0);
  const kind = can.find(q => (r -= q[1]) <= 0)?.[0],
    all = kind ? clips(kind, woman) : [];
  return all[Math.floor(chance(p) * all.length)] ?? null;
}

// ---------- two who talk ----------
/** m between two who talk */ const NEAR = 1.12;
/** m, closer than this nobody stops to talk: they would stand in each other */ const CLOSE = 0.75;
/** where somebody who stops now comes to stand; gather() in stroll.ts slows them down */
const halt = (p: Person) => {
  const far = (p.v * p.v) / 4.4;
  return [p.x + Math.sin(p.yaw) * far, p.z + Math.cos(p.yaw) * far];
};
/** Whoever stops looks for somebody near to talk to: that one stops, too. */
export function meet(p: Person, folk: Person[]) {
  if (p.officer || p.phone || p.mate || chance(p) < 0.6) return;
  const [x, z] = halt(p);
  let best: Person | null = null,
    far = 5;
  for (const o of folk) {
    if (o === p || !o.here || o.mine || o.officer || o.guise || o.mate || o.phone || o.state > WAIT || o.edge !== p.edge || o.limp > 0.1) continue;
    const [ox, oz] = halt(o),
      d = Math.hypot(ox - x, oz - z);
    if (d > CLOSE && d < far && Math.abs(o.y - p.y) < 1) [best, far] = [o, d];
  }
  if (!best) return;
  pair(p, best);
  p.comes = true;
}
/** From now on they talk with one another. */
export function pair(p: Person, o: Person) {
  const until = 12 + chance(p) * 20;
  for (const [a, b] of [[p, o], [o, p]]) Object.assign(a, { mate: b, state: WAIT, since: 0, until, comes: false, speaks: a === p });
}
/** Where they turn to while they stand; `ux`, `uz`: the way along the pavement.
 *  Answers the way to the other one and how fast they go there, or null if there is nobody. */
export function converse(p: Person, dt: number, ux: number, uz: number): [number, number, number] | null {
  const o = p.mate;
  if (o && (p.state !== WAIT || !o.here || o.mate !== p || o.state !== WAIT || Math.abs(o.y - p.y) > 1)) p.mate = null;
  if (!p.mate || !o) {
    // most turn towards those who pass: they walk on the right
    if (p.state === WAIT && !p.officer && p.v < 0.05 && own(p, 3.1) < 0.7) turn(p, Math.atan2(ux, uz) + 0.4 + own(p, 5.3) * 0.9, dt, false);
    return null;
  }
  const dx = o.x - p.x,
    dz = o.z - p.z,
    d = Math.hypot(dx, dz) || 1;
  // as long as the other one still rolls to a stop, they have not arrived
  if (p.comes && (d > NEAR || o.v > 0.05) && p.since < 9) return [dx / d, dz / d, clamp(0.25 + (d - NEAR) * 1.3, 0, p.pace)];
  p.comes = false;
  if (d > (o.comes ? 9 : 2)) {
    p.mate = null;
    return null;
  }
  // not quite face to face: a little open to the side; the police mostly keep an eye on the street
  const open = p.officer ? (p.first ? 1.1 : -1.1) : (own(p, 2.3) - 0.5) * 0.7;
  if (p.v < 0.05 && !(p.officer && d > 0.98)) turn(p, Math.atan2(dx, dz) + open, dt, false);
  return [dx / d, dz / d, 0];
}

/** Two officers who stop talk, too. */
export function beside(p: Person) {
  const a = p.first!;
  if (p.state !== WAIT || p.mate || a.state !== WAIT || Math.hypot(a.x - p.x, a.z - p.z) > 1.7) return;
  for (const [m, n] of [[p, a], [a, p]]) Object.assign(m, { mate: n, comes: false, speaks: m === p });
}
/** Puts o opposite of p, who was just put on a pavement: they have been talking for a while. `free`: whether somebody can stand there. */
export function oppose(p: Person, o: Person, free: (x: number, z: number) => boolean) {
  const yaw = p.yaw + 0.5 + own(p, 4.7) * 2,
    x = p.x + Math.sin(yaw) * NEAR,
    z = p.z + Math.cos(yaw) * NEAR;
  if (!free(x, z) || !free(p.x, p.z)) return false;
  Object.assign(o, { x, z, y: p.y, yaw: yaw + Math.PI, edge: p.edge, from: p.from, to: p.to, side: p.side, pace: p.pace, nerve: p.nerve });
  p.yaw = yaw;
  p.phone = o.phone = false;
  pair(p, o);
  return true;
}

// ---------- once per picture ----------
/** `kerb`: they wait to cross and look for cars; `busy`: moved by the game, they stand only for a moment */
export function attend(p: Person, dt: number, kerb: boolean, busy: boolean) {
  const I = p.idle,
    stands = p.v < 0.02 && !(p.state === 2),
    mate = p.mate;
  if (p.fresh) I.reset();
  I.quiet = stands ? I.quiet + dt : 0;
  I.still = clamp(I.still + (stands ? dt / 0.8 : -dt / 0.4), 0, 1);
  act(p, I, stands, dt, busy);
  I.go(dt, p.fresh);
  if (p.fresh && stands) I.still = 1;
  if (!busy) look(p, I, stands, mate, kerb, dt);
  // the shoulders come last, and not all the way
  const far = stands ? (busy ? p.turn * 0.22 : I.aim * 0.32) : 0,
    to = Math.abs(far) > 0.14 && (busy || I.since > 0.32) ? far : 0;
  I.wind += ((to - I.twist) * 12 - I.wind * 6.9) * dt;
  I.twist += I.wind * dt;
}
function act(p: Person, I: Idle, stands: boolean, dt: number, busy: boolean) {
  const now = I.now,
    kind = now?.kind,
    woman = !!LOOKS[p.variant].woman,
    done = I.did.at(-1),
    over = now && done && done.t > lasts(now, done.again) - FADE;
  if (p.phone && !p.umbrella) {
    // some call somebody, also on the way
    const want = own(p, 1.7) < 0.4 ? 'call' : stands ? 'text' : null;
    if (kind === want ? over : want || now) {
      const [c] = want ? clips(want, woman) : [];
      // it goes on for as long as they have the telephone
      I.begin(c ?? null, 99, kind === want && c?.hold ? c.hold[0] / 5 : p.fresh && c?.hold ? (c.hold[0] + chance(p) * 5) / 5 : 0);
    }
    return;
  }
  const phone = kind === 'text' || kind === 'call';
  if (!stands) {
    if (phone) I.begin(null);
    else if (now && !I.still) I.did.length = 0;
    I.pause = busy ? 5 + chance(p) * 4 : 0.6 + chance(p) * 1.8;
    return;
  }
  const mate = p.mate;
  if (mate && !p.comes && !mate.comes) {
    if (p.speaks ? kind !== 'talk' || over : kind === 'talk' || over || !now) {
      if (p.speaks && kind === 'talk') {
        // now it is the turn of the other one
        p.speaks = false;
        mate.speaks = true;
      }
      const c = choose(p, p.speaks ? (p.umbrella ? HEARS : [['talk', 1]]) : HEARS);
      if (c || now) I.begin(c, c?.hold ? Math.floor(chance(p) * 2) : 0, p.fresh && c ? chance(p) * lasts(c, 0) * 0.5 : 0);
    }
    return;
  }
  if (over || phone || kind === 'talk') {
    I.begin(null);
    I.pause = (busy ? 6 : 1) + chance(p) * (busy ? 9 : 4);
    return;
  }
  if (now || I.quiet < 0.8) return;
  I.pause -= dt;
  if (I.pause > 0 && !p.fresh) return;
  const c = choose(p, p.officer || busy ? BRIEF : ALONE);
  if (!c) return;
  const again = c.hold ? Math.floor(chance(p) * 3) : 0;
  I.begin(c, again, p.fresh ? chance(p) * lasts(c, again) * 0.7 : 0);
}
/** Where they look: somewhere for a while, then somewhere else. */
function look(p: Person, I: Idle, stands: boolean, mate: Person | null, kerb: boolean, dt: number) {
  I.since += dt;
  I.blink += dt;
  const kind = stands ? I.now?.kind : undefined;
  if (!stands) {
    I.aim = p.turn;
    I.spin = I.eye = I.down = 0;
    I.since = 9;
    return;
  }
  const seen = kind === 'watch' || kind === 'chin' || kind === 'text',
    face = mate && !p.comes ? clamp(wrap(Math.atan2(mate.x - p.x, mate.z - p.z) - p.yaw), -1.2, 1.2) : null;
  if (I.since > I.stay) {
    const was = I.aim,
      side = chance(p) < 0.5 ? -1 : 1,
      r = chance(p);
    if (seen) I.aim = 0;
    else if (kerb) I.aim = (was > 0 ? -1 : 1) * (0.7 + r * 0.45);
    else if (face !== null) I.aim = chance(p) < (p.speaks ? 0.35 : 0.15) ? face + side * (0.25 + r * 0.5) : face;
    else I.aim = chance(p) < 0.5 ? side * r * 0.22 : side * (0.35 + r * 0.7);
    I.aim = clamp(I.aim, -1.25, 1.25);
    I.stay = kerb ? 0.9 + chance(p) * 0.8 : face !== null && I.aim !== face ? 0.7 + chance(p) : 1.4 + chance(p) * 3.6;
    I.since = 0;
    if (Math.abs(I.aim - was) > 0.45) I.blink = 0;
  } else if (face !== null && Math.abs(I.aim - face) < 0.2) I.aim = face;
  // small glances are for the eyes alone
  const head = I.since < 0.13 && Math.abs(I.aim - p.turn - I.twist) > 0.1 ? p.turn : I.aim * (Math.abs(I.aim) < 0.24 ? 0.3 : 0.86) - I.twist;
  I.spin += ((head - p.turn) * 46 - I.spin * 13.6) * dt;
  p.turn += I.spin * dt;
  I.eye += (clamp(I.aim - p.turn - I.twist, -0.3, 0.3) - I.eye) * Math.min(1, dt * 40);
  I.down += ((kind === 'text' || kind === 'watch' ? -0.1 : 0) - I.down) * Math.min(1, dt * 8);
}
/** The eyes: after gaze(), which wrote how far they are closed, and turned aside and up. */
export function stare(p: Person, L: Float32Array, o: number) {
  const I = p.idle;
  if (p.mine || p.state > WAIT || p.v >= 0.02) return;
  L[o + 1] = clamp(I.eye + L[o + 1] * 0.25, -0.33, 0.33);
  L[o + 2] = clamp(I.down + L[o + 2] * (I.down ? 0.4 : 0.8), -0.12, 0.12);
  if (I.blink < 0.2) L[o] = Math.max(L[o], Math.sin((I.blink / 0.2) * Math.PI) * 0.95);
}
