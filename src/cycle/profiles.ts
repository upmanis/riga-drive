// One row per bicycle: how strong its rider is and how it rolls, brakes and leans. ride.ts makes it move.
import type { Profile } from '../vehicles';

/** how each bicycle differs */
export interface Pace {
  /** W that the rider keeps up */ power: number;
  /** m/s², pulling away */ start: number;
  /** m/s² */ brake: number;
  /** air, per kg */ drag: number;
  /** rolling, m/s²: asphalt, setts, grass */ roll: [number, number, number];
  /** how far it may lean, radians: asphalt, setts, grass */ lean: [number, number, number];
}
/** metres per second walking backwards with the bicycle between the legs */ export const BACK = 1.1;

/** What the rest of the game wants to know about something that is driven; most of it is about engines and never used here. */
const cycle = (id: string, axle: number, wr: number, cycle: Pace, eyes: [number, number]): Profile => {
  const mass = 95; /* with somebody on it */
  const body = { hw: 0.28, hl: 0.9, zc: 0, mass, iz: (mass * (1.8 ** 2 + 0.56 ** 2)) / 12 };
  const flat = { a: axle, b: axle, tr: 0, along: 4 * axle, across: 1, pitchSpan: 2 * axle, rollSpan: 1 };
  const motor = { torque: () => 0, idle: 0, limit: 1, up: 1e9, down: 0, shiftUp: 0, shiftDown: 0, launch: 0, gears: [1], final: 1, efficiency: 1, front: 0 };
  return {
    id,
    body,
    ...flat,
    ...motor,
    wr,
    cg: 1,
    reverse: [0, BACK],
    brake: 0,
    brakeFront: 0.5,
    grip: [1, 1, 1],
    rear: 1,
    stiff: [1, 1],
    hand: 1,
    calm: 0,
    lock: 0.7,
    lockAt: 5,
    lockLeast: 0,
    lockRate: 3,
    drag: 0,
    roll: 0,
    rollGrass: 0,
    heave: [1, 1],
    pitching: [1, 1],
    rolling: [1, 1],
    dive: 0,
    lean: 0,
    hull: [
      {
        hw: 0.22,
        faces: [
          [0, 1, 0.9],
          [0, -1, 0.9],
          [1, 0, 1.05],
          [-1, 0, -0.1],
        ],
      },
    ],
    tops: { bonnet: [0.3, 1], roof: 1.1, boot: [-0.7, 0.8] },
    door: [0.3, 0, 1],
    cam: { near: [3.9, 1.95], far: [6.6, 2.75], bonnet: eyes },
    engine: 'electric',
    cycle,
  };
};
export const CYCLES: Profile[] = [
  cycle('bikeTown', 0.54, 0.335, { power: 300, start: 1.7, brake: 4.3, drag: 0.0052, roll: [0.08, 0.16, 0.55], lean: [0.5, 0.4, 0.28] }, [0.14, 1.68]),
  cycle('bikeSport', 0.54, 0.34, { power: 380, start: 2, brake: 4.8, drag: 0.0042, roll: [0.06, 0.2, 0.8], lean: [0.58, 0.42, 0.26] }, [0.36, 1.5]),
  cycle('bikeCourier', 0.53, 0.35, { power: 330, start: 1.8, brake: 4.6, drag: 0.0048, roll: [0.08, 0.14, 0.45], lean: [0.52, 0.43, 0.32] }, [0.2, 1.62]),
];
