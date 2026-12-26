import file from './idle.bin?url&inline';
import { clamp, mix } from '../math';
import { ARM, CHEST, FOREARM, HAND, SKULL, plain } from './rig';
/** What people do while they stand, from motion capture made ready by tools/people/idle.mjs: arms folded, hands on the hips, the weight from one leg to
 *  the other, a look at the watch, talking and listening, a telephone at the ear. Who does what and when is decided in company.ts. */

export type Kind = 'fold' | 'watch' | 'hip' | 'shift' | 'chin' | 'hair' | 'clasp' | 'talk' | 'listen' | 'nod' | 'text' | 'call';
export interface Clip {
  kind: Kind;
  woman: boolean;
  /** `n` pictures from `at` on */ at: number;
  n: number;
  /** the pictures between which it may go to and fro */ hold: [number, number] | null;
}
/** as in motion.ts: 13 joints and both feet, then the turns of 20 bones */
const POINTS = 39,
  TURNS = 45,
  WIDE = 125,
  /** pictures a second */ RATE = 5;
const bytes = Uint8Array.from(atob(file.slice(file.indexOf(',') + 1)), c => c.charCodeAt(0)),
  head = new DataView(bytes.buffer).getUint32(0, true),
  CLIPS = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + head))) as Clip[],
  PICTURES = CLIPS.reduce((n, c) => n + c.n, 0),
  JOINT = new Int16Array(bytes.buffer, 4 + head, PICTURES * TURNS),
  TURN = new Int8Array(bytes.buffer, 4 + head + JOINT.byteLength);
export const clips = (kind: Kind, woman: boolean) => CLIPS.filter(c => c.kind === kind && c.woman === woman);

/** seconds that it takes with so many times to and fro */
export const lasts = (c: Clip, again: number) => (c.n - 1 + (c.hold ? 2 * again * (c.hold[1] - c.hold[0]) : 0)) / RATE;
/** which picture is seen after t seconds; where it turns back it slows down first */
function pictureAt(c: Clip, again: number, t: number) {
  const f = clamp(t, 0, lasts(c, again)) * RATE;
  if (!c.hold || !again || f <= c.hold[0]) return f;
  const [a, b] = c.hold,
    long = b - a,
    u = (f - a) / long;
  if (u >= 2 * again + 1) return f - 2 * again * long;
  const near = Math.round(u),
    soft = 0.12,
    off = Math.abs(u - near),
    away = near > 0 && near < 2 * again + 1 && off < soft ? (off * off) / (2 * soft) + soft / 2 : off;
  return a + long * (near % 2 ? 1 - away : away);
}

/** s, in which one thing goes over into the next */ export const FADE = 0.9;
const soft = (t: number) => t * t * (3 - 2 * t);
/** one of the things they do, how often it goes to and fro, since when, and how much of it is seen */
export interface Doing {
  /** null: they only stand or walk */ clip: Clip | null;
  again: number;
  t: number;
  share: number;
}
/** for these the hands may stay where they are; a telephone takes only one */ const REST: Kind[] = ['nod', 'listen', 'text', 'call'];
/** What somebody who stands is doing. */
export class Idle {
  /** the last is what they do now; each covers those before it as far as its share, which rises to 1 */ did: Doing[] = [];
  /** 1 = they stand, 0 = they walk; in between arms and trunk go over into the walk */ still = 0;
  /** how far the shoulders are turned, to their left, rad */ twist = 0;
  /** seconds they have stood, and until they do something again */ quiet = 0;
  pause = 1;
  /** where they look, to their left, rad: since when, and for how long; the eyes are there first */ aim = 0;
  since = 9;
  stay = 1;
  eye = 0;
  down = 0;
  /** how fast head and shoulders turn, rad/s */ spin = 0;
  wind = 0;
  /** seconds since they began to blink, because they look somewhere else */ blink = 9;
  /** for chance of their own */ seed = 0;
  reset() {
    Object.assign(this, { did: [], still: 0, twist: 0, quiet: 0, pause: 1, aim: 0, since: 9, stay: 1, eye: 0, down: 0, spin: 0, wind: 0, blink: 9 });
  }
  get now(): Clip | null {
    return this.did.at(-1)?.clip ?? null;
  }
  /** how much of the arm with the telephone is known from the recording */
  get phone() {
    let sum = 0;
    this.each((d, w) => {
      if (d.clip.kind === 'text' || d.clip.kind === 'call') sum += w;
    });
    return Math.min(1, sum);
  }
  /** how much a recording needs their hands, which then are neither in the pockets nor behind the back */
  get hands() {
    let sum = 0;
    this.each((d, w) => {
      if (!REST.includes(d.clip.kind)) sum += w;
    });
    return Math.min(1, sum) * soft(this.still);
  }
  /** those of them that are seen, and how much */
  each(f: (d: Doing & { clip: Clip }, share: number) => void) {
    let rest = 1;
    for (let k = this.did.length - 1; k >= 0 && rest > 0; k--) {
      const d = this.did[k],
        w = rest * soft(d.share);
      if (d.clip && w > 0) f(d as Doing & { clip: Clip }, w);
      rest -= w;
    }
  }
  /** Begins something, from its second t on; what they did until now fades. */
  begin(clip: Clip | null, again = 0, t = 0) {
    this.did.push({ clip, again, t, share: 0 });
  }
  /** Goes on with it for dt seconds. `whole`: all of it is seen at once */
  go(dt: number, whole: boolean) {
    for (const d of this.did) {
      d.t += dt;
      d.share = whole ? 1 : Math.min(1, d.share + dt / FADE);
    }
    const top = this.did.findLastIndex(d => d.share === 1);
    if (top > 0) this.did.splice(0, top);
    if (this.did.length === 1 && !this.did[0].clip && this.did[0].share === 1) this.did.length = 0;
  }
}

const C = new Float32Array(WIDE),
  FA = new Float32Array(180),
  FB = new Float32Array(180);
/** adds `share` of a clip to C, on a smooth curve through its pictures */
function add({ clip, again, t }: Doing & { clip: Clip }, share: number) {
  const f = pictureAt(clip, again, t),
    k = Math.min(clip.n - 2, Math.floor(f)),
    u = f - k,
    at = (d: number) => clip.at + clamp(k + d, 0, clip.n - 1),
    [p, q, r, s] = [at(-1), at(0), at(1), at(2)],
    u2 = u * u,
    u3 = u2 * u,
    [a, b, c, d] = [(2 * u2 - u3 - u) / 2, (3 * u3 - 5 * u2 + 2) / 2, (4 * u2 - 3 * u3 + u) / 2, (u3 - u2) / 2].map(v => v * share);
  for (let n = 0; n < TURNS; n++) {
    const v = JOINT[p * TURNS + n] * a + JOINT[q * TURNS + n] * b + JOINT[r * TURNS + n] * c + JOINT[s * TURNS + n] * d;
    C[n] += v / (n < POINTS ? 10000 : 32000);
  }
  const N = WIDE - TURNS;
  for (let n = 0; n < N; n += 4) {
    let same = 0;
    for (let m = n; m < n + 4; m++) same += C[TURNS + m] * TURN[q * N + m];
    const z = same < 0 ? -1 / 127 : 1 / 127;
    for (let m = n; m < n + 4; m++) C[TURNS + m] += (TURN[p * N + m] * a + TURN[q * N + m] * b + TURN[r * N + m] * c + TURN[s * N + m] * d) * z;
  }
}
/** the turn at C[k] takes the place of `share` of the one at W[k] */
function toward(W: Float32Array, k: number, share: number) {
  let same = 0,
    l = 0;
  for (let m = k; m < k + 4; m++) same += W[m] * C[m];
  const f = same < 0 ? -share : share;
  for (let m = k; m < k + 4; m++) {
    W[m] = W[m] * (1 - share) + C[m] * f;
    l += W[m] * W[m];
  }
  l = 1 / Math.sqrt(l || 1);
  for (let m = k; m < k + 4; m++) W[m] *= l;
}
const HEAD = 0,
  SH = 3,
  EL = 9,
  HA = 15,
  HI = 21;
type V3 = [number, number, number];
/** The bone from joint a to joint b in W, turned `share` of the way to `to`, which is how it is in the recording. If that is far round, it goes by way of
 *  `past`, before the chest. Joints that went straight to their new place would pass by the shoulder, and the elbow would snap round. */
function swing(W: Float32Array, a: number, b: number, to: V3, past: V3, share: number): V3 {
  const from: V3 = [W[b] - W[a], W[b + 1] - W[a + 1], W[b + 2] - W[a + 2]],
    l = Math.hypot(...from) || 1e-6,
    m = Math.hypot(...to) || 1e-6,
    same = (from[0] * to[0] + from[1] * to[1] + from[2] * to[2]) / (l * m),
    round = share * (1 - share) * (1 - same) * WAY,
    way = [0, 1, 2].map(n => (from[n] / l) * (1 - share) + (to[n] / m) * share + past[n] * round) as V3,
    long = mix(l, m, share) / (Math.hypot(...way) || 1);
  return way.map(v => v * long) as V3;
}
/** how far before the chest an arm goes round */ const WAY = 2;
/** Changes how somebody stands or walks, W: joints, feet and turns as in motion.ts, into what they do. `go`: 0 = they stand, 1 = they walk;
 *  `plant`: where their feet stand. The arms go over into the walk more slowly than the legs. */
export function settle(I: Idle, go: number, W: Float32Array, plant: Float32Array) {
  const still = soft(I.still);
  let all = 0;
  I.each((_, w) => {
    all += w;
  });
  if (all > 0.001) {
    C.fill(0);
    I.each((d, w) => add(d, w / all));
    const low = all * still * (1 - go),
      arm = all * still,
      // who has a telephone at the ear keeps it there while they walk
      phone = mix(arm, all, I.phone / all);
    if (low)
      for (let k = SH; k < TURNS; k++) if (k < EL || (k >= HI && k < POINTS)) W[k] += (C[k] - W[k]) * low;
    if (low) {
      for (const s of [0, 3]) {
        const f = POINTS + s;
        for (let k = f; k < f + 3; k++) W[k] += (C[k] - W[k]) * low;
        const l = Math.hypot(W[f], W[f + 1], W[f + 2]) || 1;
        for (let k = f; k < f + 3; k++) W[k] /= l;
        plant[s + 1] += (C[33 + s] - plant[s + 1]) * low;
        if (plant[s]) plant[s + 2] += (C[35 + s] - plant[s + 2]) * low;
      }
    }
    // head and arms, seen from the chest
    plain(C, undefined, 0, FA);
    plain(W, undefined, 0, FB);
    const chest = CHEST * 9,
      mid = (J: Float32Array, n: number) => (J[SH + n] + J[SH + 3 + n]) / 2;
    /** the way (x, y, z), seen from the chest of the recording, as their own chest is turned */
    const seen = (x: number, y: number, z: number) => {
      const at = (r: number) => x * FA[chest + r] + y * FA[chest + r + 1] + z * FA[chest + r + 2],
        [p, q, r] = [at(0), at(3), at(6)];
      return [0, 1, 2].map(n => p * FB[chest + n] + q * FB[chest + 3 + n] + r * FB[chest + 6 + n]) as V3;
    };
    if (phone) {
      const to = seen(C[HEAD] - mid(C, 0), C[HEAD + 1] - mid(C, 1), C[HEAD + 2] - mid(C, 2));
      for (let n = 0; n < 3; n++) W[HEAD + n] = mix(W[HEAD + n], mid(W, n) + to[n], phone);
    }
    for (const s of [0, 3]) {
      const share = s ? phone : arm,
        [a, b, c] = [SH + s, EL + s, HA + s],
        side = s ? -0.4 : 0.4,
        past = [0, 1, 2].map(n => FB[chest + 6 + n] + side * FB[chest + n]) as V3,
        bone = (from: number, to: number) => swing(W, from, to, seen(C[to] - C[from], C[to + 1] - C[from + 1], C[to + 2] - C[from + 2]), past, share);
      if (!share) continue;
      const upper = bone(a, b),
        fore = bone(b, c);
      for (let n = 0; n < 3; n++) {
        W[b + n] = W[a + n] + upper[n];
        W[c + n] = W[b + n] + fore[n];
      }
    }
    for (let b = 0; b < 20; b++) {
      const right = b === SKULL || b === ARM + 1 || b === FOREARM + 1 || b === HAND + 1,
        left = b === ARM || b === FOREARM || b === HAND,
        share = right ? phone : left ? arm : low;
      if (share) toward(W, TURNS + b * 4, share);
    }
  }
  const twist = I.twist * still * (1 - go);
  if (!twist) return;
  // the shoulders turn over the hips
  const c = Math.cos(twist),
    s = Math.sin(twist),
    x0 = (W[HI] + W[HI + 3]) / 2,
    z0 = (W[HI + 2] + W[HI + 5]) / 2;
  for (let j = 0; j < HI; j += 3) {
    const x = W[j] - x0,
      z = W[j + 2] - z0;
    W[j] = x0 + x * c + z * s;
    W[j + 2] = z0 + z * c - x * s;
  }
}
