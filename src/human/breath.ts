import type { Person } from '../crowd';
import { clamp } from '../math';
/** Everybody breathes: slowly while they stand, sit or lie, fast and deep once they have run, and for a while after that. The chest widens, mostly to the
 *  front, the belly a little, and shoulders and head rise by some millimetres. rig.ts and `bones` in body.ts draw it from `air`. */

/** breaths a second, at rest and out of breath */ const PACE = [0.25, 0.65];
/** how much air they take in: 1 is a quiet breath */ const DEEP = [1, 2.1];
/** m/s, from which walking or running makes them breathe harder, and at which they are quite out of breath */ const TIRING = [1.6, 4.5];
/** seconds until they are out of breath, and until they have got it back */ const LONG = [7, 18];
/** share of a breath that goes in; letting it out takes longer */ const IN = 0.42;

/** Once for each picture. */
export function breathe(p: Person, dt: number) {
  const hard = p.state === 3 /* on the ground */ ? 0 : clamp((p.v - TIRING[0]) / (TIRING[1] - TIRING[0]), 0, 1);
  p.puff += clamp(hard - p.puff, -dt / LONG[1], dt / LONG[0]);
  if (p.dead) {
    p.air *= Math.exp(-dt * 2);
    return;
  }
  // nobody begins at the same moment
  if (p.breath < 0) p.breath = (p.scale * 7919) % 1;
  p.breath = (p.breath + dt * (PACE[0] + (PACE[1] - PACE[0]) * p.puff)) % 1;
  const t = p.breath;
  const full = t < IN ? (1 - Math.cos((Math.PI * t) / IN)) / 2 : (1 + Math.cos((Math.PI * (t - IN)) / (1 - IN))) / 2;
  // the straps of the box hold the chest of a courier
  p.air = full * (DEEP[0] + (DEEP[1] - DEEP[0]) * p.puff) * (p.guise ? 0.5 : 1);
}

/** by how much a quiet breath widens the parts of the trunk, from the hips up: to the front, and to the sides */
const FRONT = [0, 0.018, 0.028, 0.036],
  SIDE = [0, 0.004, 0.01, 0.016];
export const swell = (bone: number, air: number, side: boolean) => 1 + (side ? SIDE : FRONT)[bone] * air;
/** m, by which it raises shoulders and head, and the elbows; hands stay where they hold something */
const LIFT = [0.003, 0.0035, 0.0035, 0.0015, 0.0015];
const RAISED = new Float32Array(45);
/** The joints with that lift; those given stay as they are. */
export function lifted(J: Float32Array, air: number) {
  RAISED.set(J);
  LIFT.forEach((h, k) => {
    RAISED[k * 3 + 1] += h * air;
  });
  return RAISED;
}
