import type { Gait } from '../body';
import { ELL, HAL, HEAD, HIL, KNL, LIMBS, PLANT, SHL, bend } from '../body';
import { clamp, mix } from '../math';
import type { Steps } from './steps';
/** How the player carries the body. The controls turn and move them at once; what is here only follows from that. The head looks where they are about to go,
 *  the chest goes with it, hips and feet come after. They lean into what they do, come to rest with a little swing, and shift their weight while they wait. */

/** a value that is drawn to its goal like a weight on a spring: its place and how fast it moves */
class Spring {
  at = 0;
  private by = 0;
  /** quick: 1/s; soft: 1 = no swinging past the goal, less = a little */
  constructor(
    private quick: number,
    private soft: number,
  ) {}
  to(goal: number, dt: number) {
    const w = this.quick;
    this.by = (this.by + (goal - this.at) * w * w * dt) / (1 + 2 * this.soft * w * dt + w * w * dt * dt);
    this.at += this.by * dt;
    return this.at;
  }
  /** both together are a way to lean, which stays as it is in the city when they turn by `yaw` to the left */
  static turn(ahead: Spring, left: Spring, yaw: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    [ahead.at, left.at] = [ahead.at * c + left.at * s, left.at * c - ahead.at * s];
    [ahead.by, left.by] = [ahead.by * c + left.by * s, left.by * c - ahead.by * s];
  }
  rest() {
    this.at = this.by = 0;
  }
}

const /** how far the chest turns ahead of the hips, and the head ahead of both, rad */ CHEST = 0.42,
  LOOK = 1.15,
  /** how far the hips stay behind with the feet, rad */ BEHIND = 0.3,
  /** lean for each m/s² of speeding up and braking, and at most, rad */ LEAN = 0.028,
  /** how far they bend the knees at most, m */ LOW = 0.045,
  /** somebody who waits puts the weight on the other leg after about so many seconds, and moves the hips that far, m */ SHIFT = 6.5,
  OVER = 0.045,
  /** and looks at something else after, s */ GLANCE = 2.3;
/** the same number, 0 to 1, for the same question */
const chance = (n: number) => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};

/** what they do: speeding up, m/s²; how fast they turn, rad/s; how far to the left what they want lies, rad, or null; and where the camera looks */
export interface Doing {
  gain: number;
  spin: number;
  off: number | null;
  look: number;
}
export class Bearing {
  /** the chest ahead of the hips, and the hands, which come after it */ private chest = new Spring(17, 0.8);
  private hands = new Spring(13, 0.65);
  private head = new Spring(19, 0.95);
  private surge = new Spring(13, 0.62);
  private bank = new Spring(14, 0.75);
  private low = new Spring(13, 0.7);
  private over = new Spring(3.2, 1);
  /** seconds they have stood */ private waits = 0;
  private hips = 0;
  /** how far the pose itself has the hips to the left of the middle of the feet, m */ private leans = 0;

  /** Once for each step of the walker. */
  follow(p: Gait & { puff: number }, { gain, spin, off, look }: Doing, dt: number) {
    const idle = p.v < 0.1 && off === null;
    this.waits = idle ? this.waits + dt : 0;
    // turning on the spot the chest leads more than in a curve, where the whole body leans
    this.chest.to(clamp((off ?? 0) * 0.5, -CHEST, CHEST) * (p.v > 2 ? 0.6 : 1), dt);
    this.hands.to(this.chest.at, dt);
    const camera = Math.abs(look) > 2.2 ? 0 : clamp(look, -0.95, 0.95),
      n = Math.floor(this.waits / GLANCE),
      // most of the time they look straight on
      glance = this.waits > GLANCE && chance(n) < 0.45 ? (chance(n + 0.5) - 0.5) * 1.3 : 0,
      ahead = off === null ? camera * 0.85 + glance : clamp(off, -LOOK, LOOK) + camera * 0.4 * clamp(1 - Math.abs(off) * 2, 0, 1);
    p.turn = this.head.to(clamp(ahead, -LOOK, LOOK), dt) - this.chest.at;
    Spring.turn(this.surge, this.bank, spin * dt);
    // out of breath they stoop a little while they stand
    p.surge = this.surge.to(clamp(gain * LEAN * (gain < 0 ? 1 - 0.5 * Math.min(1, Math.abs(spin) / 5) : 1), -0.17, 0.15) + (idle ? p.puff * 0.09 : 0), dt);
    p.bank = this.bank.to(clamp(((spin * p.v) / 9.81) * 0.55, -0.2, 0.2), dt);
    this.low.to(clamp((-gain - 2) * 0.008, 0, LOW) + Math.min(Math.abs(spin * p.v) * 0.0008, 0.012), dt);
    const m = Math.floor(this.waits / SHIFT + 0.3 * Math.sin(this.waits * 0.37));
    this.over.to(this.waits > 1.2 ? (m & 1 ? 1 : -1) * OVER * (0.6 + 0.4 * chance(m * 3 + 0.2)) - this.leans : 0, dt);
  }
  /** Right after pose() and before the feet are set: does it to the joints in J. */
  shape(p: Gait, J: Float32Array, steps: Steps | null, dt: number) {
    const [LA, LB] = LIMBS[p.variant],
      C = Math.cos(p.yaw),
      S = Math.sin(p.yaw),
      k = p.scale,
      f = steps?.feet,
      late = f ? clamp((f[0].turn + f[1].turn) * 0.3, -BEHIND, BEHIND) : 0;
    this.hips = mix(this.hips, late, 1 - Math.exp(-dt * 18));
    const middle = (J[HIL * 3] + J[HIL * 3 + 3]) / 2 - p.x,
      deep = (J[HIL * 3 + 2] + J[HIL * 3 + 5]) / 2 - p.z,
      stand = ((PLANT[1] + PLANT[4]) / 2) * k;
    this.leans += (middle * C - deep * S - stand - this.leans) * (1 - Math.exp(-dt * 3));
    /** turns a joint about the upright line through the middle of the body */
    const wind = (j: number, by: number) => {
      const o = j * 3,
        c = Math.cos(by),
        s = Math.sin(by),
        x = J[o] - p.x,
        z = J[o + 2] - p.z;
      J[o] = p.x + x * c + z * s;
      J[o + 2] = p.z - x * s + z * c;
    };
    /** and moves it, seen from the person */
    const push = (j: number, left: number, up: number, ahead = 0) => {
      const o = j * 3;
      J[o] += (left * C + ahead * S) * k;
      J[o + 1] += up * k;
      J[o + 2] += (ahead * C - left * S) * k;
    };
    const over = this.over.at,
      low = this.low.at + Math.abs(over) * 0.12;
    for (const s of [0, 1]) {
      const side = s ? -1 : 1;
      wind(HIL + s, this.hips);
      wind(SHL + s, this.chest.at);
      wind(ELL + s, (this.chest.at + this.hands.at) / 2);
      wind(HAL + s, this.hands.at);
      // the hip over the leg that stands is the higher one, and the shoulder on that side the lower
      push(HIL + s, over, side * over * 0.25 - low);
      for (const j of [SHL, ELL, HAL]) push(j + s, over * 0.45, -side * over * 0.2 - low);
    }
    wind(HEAD, this.chest.at);
    // the head stays more upright than the trunk
    push(HEAD, over * 0.3 - (p.bank ?? 0) * 0.1, -low, -(p.surge ?? 0) * 0.1);
    for (const s of [0, 1]) {
      const a = (SHL + s) * 3,
        m = (ELL + s) * 3;
      bend(J, SHL + s, ELL + s, HAL + s, LA * k, LB * k, J[m] - J[a], J[m + 1] - J[a + 1], J[m + 2] - J[a + 2]);
    }
    // the knees go along with the hips until steps.ts bends them
    for (const s of [0, 1]) {
      wind(KNL + s, this.hips / 2);
      push(KNL + s, over * 0.5, -low / 2);
    }
  }
  /** they have been put somewhere */
  rest() {
    for (const s of [this.chest, this.hands, this.head, this.surge, this.bank, this.low, this.over]) s.rest();
    this.waits = this.hips = this.leans = 0;
  }
}
