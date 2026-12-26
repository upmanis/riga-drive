import type { Axle } from './axles';
import type { V3 } from './math';
import { CYCLES, type Pace } from './cycle/profiles';
/** How much of its grip a soaked surface takes away: asphalt, setts, grass. */ export const WET = [.25, .3, .2];
/**
 * How each vehicle drives: one row per model. Change a number here and only that model changes.
 * Metres, kilograms, seconds, newtons, radians. +x is the vehicle's left, +z forwards; the origin is on the road midway between the axles.
 */
export interface Shape { /** half width, half length, and how far the middle of the body lies in front of the middle of the axles */ hw: number; hl: number; zc: number; mass: number; /** resistance to turning */ iz: number }
/** a part of the body as flat faces: outward direction (up, forwards) and distance */
export interface Hull { hw: number; faces: number[][] }
export type EngineKind = 'six' | 'four' | 'flat' | 'v8' | 'v12' | 'diesel' | 'electric';
export interface Profile {
  /** as in SPEC of tools/traffic; 'e36' has a model of its own */ id: string; body: Shape;
  /** from the origin to the front and rear axle, half the track, wheel radius, height of the centre of mass */ a: number; b: number; tr: number; wr: number; cg: number;
  /** the rear axle, if its wheels are others than those in front */ back?: Axle;
  /** share of the weight that rests on the front wheels while it stands; half if missing */ ahead?: number;
  /** torque (N m) at rpm; revs at rest and at most, to change up and down at, seconds each change takes, extra revs when pulling away */ torque: (rpm: number) => number; idle: number; limit: number; up: number; down: number; shiftUp: number; shiftDown: number; launch: number;
  /** one gear is enough for an electric car */ gears: number[]; final: number; efficiency: number; /** share of the drive that reaches the front wheels */ front: number; /** force and top speed backwards */ reverse: [number, number];
  /** force of the brakes, and their share in front */ brake: number; brakeFront: number;
  /** grip on asphalt, setts, grass */ grip: V3; /** the rear tyres against the front ones */ rear: number; /** how sharply the tyres answer, front and rear */ stiff: [number, number]; /** sideways grip the rear tyres keep under the handbrake */ hand: number; /** traction control: the most of the grip that the engine may use, the rest is left for steering; none if missing; with it, a sliding tail also takes the power away */ traction?: number; /** how fast a slide is calmed, per second */ calm: number;
  /** steering: largest angle, speed at which it has halved, least angle, how fast it turns */ lock: number; lockAt: number; lockLeast: number; lockRate: number;
  /** air, rolling on a road, rolling on grass */ drag: number; roll: number; rollGrass: number;
  /** what the ground's slope is divided by: along and across; and for the lean of the body */ along: number; across: number; pitchSpan: number; rollSpan: number;
  /** spring and damping of height, pitch and roll; how much it dives and leans */ heave: [number, number]; pitching: [number, number]; rolling: [number, number]; dive: number; lean: number;
  /** the body as people hit it; bonnet, roof and boot heights for things that fall on it: [in front of z, height], roof, [behind z, height] */ hull: Hull[]; tops: { bonnet: [number, number]; roof: number; boot: [number, number] };
  /** where the driver's seat is, on the left side: x of the outside of the door, z of the seat, height of the seat */ door: V3;
  /** how far from the middle the front seats are; otherwise .4 m inside the body */ seatX?: number;
  /** camera: distance and height near and far, then forwards and up on the bonnet */ cam: { near: [number, number]; far: [number, number]; bonnet: [number, number] };
  engine: EngineKind;
  /** a bicycle: it moves by src/cycle/ride.ts, and most of the numbers above mean nothing */ cycle?: Pace;
}
export const face = (ny: number, nz: number, y: number, z: number) => { const l = Math.hypot(ny, nz); return [ny / l, nz / l, (ny * y + nz * z) / l]; };
const B: Shape = { hw: .85, hl: 2.217, zc: -.127 /* the body reaches further behind the axles than in front */, mass: 1450, iz: 2300 };
export const E36: Profile = {
  id: 'e36', seatX: 0.34, body: B, a: 1.35, b: 1.35, tr: .712, wr: .316, cg: .5,
  torque: rpm => 330 * (.62 + .38 * Math.sin(Math.min(1, Math.max(.1, rpm / 6500)) * 2.6)), idle: 900, limit: 6800, up: 5900, down: 2100, shiftUp: .22, shiftDown: .12, launch: 1500,
  gears: [3.7, 2.3, 1.62, 1.24, 1, .82], final: 3.6, efficiency: .88, front: .35, reverse: [5200, 9], brake: 14500, brakeFront: .62,
  grip: [.98, .85, .57], rear: 1.07, stiff: [10.5, 13], hand: .6, calm: 6, lock: .62, lockAt: 11, lockLeast: .035, lockRate: 3, drag: .42, roll: 190, rollGrass: 520,
  along: 5.4, across: 2.85, pitchSpan: 2.7, rollSpan: 1.42, heave: [260, 24], pitching: [170, 17], rolling: [150, 15], dive: .0055, lean: .0075,
  hull: [{ hw: B.hw, faces: [face(0, 1, 0, B.hl + B.zc), face(0, -1, 0, -(B.hl - B.zc)), face(1, .16, .72, B.hl + B.zc - .05), face(1, 0, .98, 0), face(-1, 0, .2, 0)] }, { hw: .7, faces: [face(.86, .5, .95, .93), face(1, 0, 1.36, 0), face(.8, -.6, 1.33, -1.02), face(-1, 0, .6, 0)] }],
  tops: { bonnet: [.9, .85], roof: 1.38, boot: [-1.5, 1] }, door: [.85, .1, .5], cam: { near: [6.1, 1.95], far: [9.5, 3.1], bonnet: [1.15, 1.2] }, engine: 'six',
};
/** Size and weight from SPEC in tools/traffic: length to the front and rear, width, mass. */
const shape = (front: number, rear: number, width: number, mass: number): Shape => ({ hw: width / 2, hl: (front + rear) / 2, zc: (front - rear) / 2, mass, iz: mass * ((front + rear) ** 2 + width * width) / 12 });
/** What follows from the axles (half the wheelbase) and the full track: the centre of mass is taken to be midway. */
const on = (axle: number, track: number) => ({ a: axle, b: axle, tr: track / 2, along: 4 * axle, across: 2 * track, pitchSpan: 2 * axle, rollSpan: track });
/** Torque at most T from `full` revs on, never more than kW of power, nothing left at `top`. */
const pull = (T: number, kW: number, full: number, top: number) => (rpm: number) => Math.min(T * Math.min(1, .5 + .5 * rpm / full), kW * 9549 / Math.max(rpm, 1)) * Math.min(1, Math.max(0, (top - rpm) / (top * .03)));
/** Body below the windows and cabin above, each a point [height, z] on the face and how steeply it falls: bonnet, top of the body, windscreen, roof, rear window. */
const hull = (b: Shape, bonnet: number[], top: number, cabin: number, screen: number[], roof: number, back: number[]): Hull[] => { const ends = [face(0, 1, 0, b.hl + b.zc), face(0, -1, 0, b.zc - b.hl)], slope = ([y, z, k]: number[], e: number) => face(1, k * e, y, z);
  return [{ hw: b.hw, faces: [...ends, slope(bonnet, 1), face(1, 0, top, 0), face(-1, 0, .2, 0)] }, { hw: cabin, faces: [...ends, slope(screen, 1), face(1, 0, roof, 0), slope(back, -1), face(-1, 0, .6, 0)] }]; };
const O = shape(2.253, 2.436, 1.829, 1400), C = shape(2.255, 2.115, 1.79, 1350), T = shape(2.285, 2.365, 1.79, 1430), X = shape(2.3025, 2.3855, 1.902, 1900), M = shape(2.2785, 2.4155, 1.849, 1750), S = shape(2.8325, 3.0995, 2.02, 2300), P = shape(2.3255, 2.5435, 1.864, 1640);
/** 2.0 diesel, 150 hp, front drive: calm, runs wide at the limit */
const OCTAVIA: Profile = {
  id: 'octavia', seatX: 0.37, body: O, ...on(1.343, 1.539), wr: .327, cg: .54, torque: pull(340, 110, 1700, 4600), idle: 820, limit: 4600, up: 3900, down: 1350, shiftUp: .2, shiftDown: .15, launch: 900,
  gears: [3.6, 2.08, 1.36, .97, .76, .62], final: 3.4, efficiency: .9, front: 1, reverse: [4800, 9], brake: 14200, brakeFront: .71,
  grip: [.92, .81, .53], rear: 1.13, stiff: [9.2, 12.5], hand: .62, calm: 7, traction: .8, lock: .6, lockAt: 11, lockLeast: .034, lockRate: 2.6, drag: .37, roll: 175, rollGrass: 500,
  heave: [230, 22], pitching: [150, 16], rolling: [130, 14], dive: .0062, lean: .0088,
  hull: hull(O, [.8, 2.21, .16], 1.06, .72, [1.24, .71, .55], 1.46, [1.33, -1.6, .4]), tops: { bonnet: [1.05, .94], roof: 1.46, boot: [-2, 1.1] }, door: [O.hw, .1, .52], cam: { near: [6.4, 2.05], far: [9.9, 3.25], bonnet: [1.2, 1.24] }, engine: 'diesel',
};
/** hybrid, 122 hp, front drive: nine close steps stand in for the stepless gearbox, the engine's power is the same in all of them */
const COROLLA: Profile = {
  id: 'corolla', seatX: 0.38, body: C, ...on(1.32, 1.53), wr: .317, cg: .53, torque: pull(390, 86, 2100, 5200), idle: 950, limit: 5200, up: 4500, down: 2100, shiftUp: 0, shiftDown: 0, launch: 1900,
  gears: [4.9, 4.02, 3.29, 2.7, 2.21, 1.81, 1.49, 1.22, 1], final: 3.4, efficiency: .88, front: 1, reverse: [4300, 9], brake: 13400, brakeFront: .71,
  grip: [.9, .79, .52], rear: 1.15, stiff: [10, 13.5], hand: .58, calm: 7, traction: .7, lock: .615, lockAt: 11, lockLeast: .036, lockRate: 3.2, drag: .39, roll: 165, rollGrass: 480,
  heave: [240, 23], pitching: [165, 17], rolling: [140, 15], dive: .006, lean: .0085,
  hull: hull(C, [.79, 2.2, .16], .99, .72, [1.24, .8, .54], 1.42, [1.34, -1.6, .85]), tops: { bonnet: [1.2, .91], roof: 1.42, boot: [-1.95, 1] }, door: [C.hw, .1, .52], cam: { near: [6, 1.95], far: [9.4, 3.1], bonnet: [1.25, 1.22] }, engine: 'four',
};
/** the same car as an estate: heavier behind, a little lazier */
const BOLT: Profile = {
  ...COROLLA, id: 'bolt', seatX: 0.37, body: T, ...on(1.35, 1.53), cg: .55, stiff: [9.3, 12.6], grip: [.885, .775, .51], traction: .67, brake: 13600, lock: .605, lockRate: 2.8, drag: .4, roll: 178, rollGrass: 510, heave: [215, 21], pitching: [145, 16], rolling: [125, 14], dive: .0066, lean: .0094,
  hull: hull(T, [.79, 2.23, .16], 1, .72, [1.25, .82, .53], 1.42, [1.25, -2.1, 1.3]), tops: { bonnet: [1.22, .92], roof: 1.42, boot: [-2.2, 1.05] }, door: [T.hw, .11, .52], cam: { near: [6.3, 2], far: [9.8, 3.2], bonnet: [1.27, 1.23] },
};
/** diesel, 235 hp, all wheels: heavy, sure grip, leans */
const XC60: Profile = {
  id: 'xc60', seatX: 0.42, body: X, ...on(1.4325, 1.655), wr: .37, cg: .68, torque: pull(480, 173, 1700, 4700), idle: 780, limit: 4700, up: 4100, down: 1500, shiftUp: .14, shiftDown: .12, launch: 1000,
  gears: [5.25, 3.03, 1.95, 1.46, 1.22, 1, .81, .67], final: 3.1, efficiency: .85, front: .5, reverse: [6500, 9], brake: 19500, brakeFront: .73,
  grip: [.96, .86, .63], rear: 1.12, stiff: [8.6, 11.8], hand: .72, calm: 9, traction: .75, lock: .59, lockAt: 10.5, lockLeast: .034, lockRate: 2.4, drag: .5, roll: 240, rollGrass: 600,
  heave: [180, 18], pitching: [115, 13], rolling: [95, 11.5], dive: .0078, lean: .0118,
  hull: hull(X, [.97, 2.25, .17], 1.12, .77, [1.31, .8, .5], 1.63, [1.4, -2.09, 1.3]), tops: { bonnet: [1.15, 1.11], roof: 1.63, boot: [-2.2, 1.12] }, door: [X.hw, .12, .7], cam: { near: [6.6, 2.3], far: [10.1, 3.55], bonnet: [1.3, 1.45] }, engine: 'diesel',
};
/** electric motor behind, one gear, 280 hp: pushes at once, flat, the strongest grip */
const MODEL3: Profile = {
  id: 'model3', seatX: 0.38, body: M, ...on(1.4375, 1.58), wr: .335, cg: .45, torque: pull(375, 208, 1, 16200), idle: 0, limit: 17000, up: 1e9, down: 0, shiftUp: 0, shiftDown: 0, launch: 0,
  gears: [1], final: 9, efficiency: .94, front: 0, reverse: [6500, 9], brake: 19500, brakeFront: .67,
  grip: [1.08, .92, .57], rear: 1.13, stiff: [12.2, 15.5], hand: .68, calm: 10, traction: .8, lock: .6, lockAt: 11, lockLeast: .036, lockRate: 3.4, drag: .31, roll: 200, rollGrass: 640,
  heave: [310, 28], pitching: [220, 21], rolling: [210, 20], dive: .004, lean: .0045,
  hull: hull(M, [.71, 2.2, .22], 1.06, .7, [1.15, .8, .42], 1.43, [1.31, -1.6, .31]), tops: { bonnet: [1.15, .91], roof: 1.43, boot: [-2.05, 1.1] }, door: [M.hw, .12, .5], cam: { near: [6.3, 1.95], far: [9.8, 3.1], bonnet: [1.2, 1.17] }, engine: 'electric',
};
/** diesel van, 163 hp, rear drive: slow, tall, long to brake and to turn */
const SPRINTER: Profile = {
  id: 'sprinter', seatX: 0.565, body: S, ...on(1.8325, 1.73), wr: .356, cg: .85, torque: pull(360, 120, 1500, 4500), idle: 760, limit: 4500, up: 3800, down: 1350, shiftUp: .34, shiftDown: .22, launch: 800,
  gears: [5, 2.6, 1.52, 1, .79, .68], final: 3.9, efficiency: .87, front: 0, reverse: [6000, 7], brake: 19000, brakeFront: .73,
  grip: [.8, .7, .47], rear: 1.16, stiff: [7.4, 10.6], hand: .78, calm: 9, traction: .7, lock: .65, lockAt: 9.5, lockLeast: .03, lockRate: 1.9, drag: .95, roll: 320, rollGrass: 900,
  heave: [170, 18], pitching: [110, 13], rolling: [85, 11], dive: .0068, lean: .0125,
  hull: hull(S, [1.17, 2.7, .35], 1.34, .97, [1.92, 1.6, 1.04], 2.6, [2.6, -3, .5]), tops: { bonnet: [2.05, 1.28], roof: 2.61, boot: [-3.2, 2.61] }, door: [1, .75, .98], cam: { near: [8.8, 3.5], far: [12.8, 4.9], bonnet: [2.25, 1.68] }, engine: 'diesel',
};
/** police car: 2.0 diesel, 200 hp, all wheels: quick, sure and stiffer than the taxi */
const SUPERB: Profile = {
  ...OCTAVIA, id: 'superb', seatX: .38, body: P, ...on(1.4205, 1.578), wr: .334, cg: .55, torque: pull(400, 147, 1700, 4800), limit: 4800, up: 4200, down: 1500, shiftUp: .1, shiftDown: .08, launch: 1300,
  gears: [3.56, 2.53, 1.68, 1.02, .79, .64, .55], final: 4.05, front: .55, reverse: [6200, 9], brake: 18600, brakeFront: .7,
  grip: [1.03, .91, .6], rear: 1.12, stiff: [10.8, 13.8], hand: .66, calm: 8, traction: .85, lock: .6, lockRate: 3, drag: .36, roll: 195, rollGrass: 540,
  heave: [260, 25], pitching: [175, 18], rolling: [160, 17], dive: .0052, lean: .0068,
  hull: hull(P, [.8, 2.25, .16], 1.06, .72, [1.24, .72, .55], 1.42, [1.33, -1.6, .4]), tops: { bonnet: [1.12, .95], roof: 1.42, boot: [-2.15, 1.05] }, door: [P.hw, .12, .52],
  cam: { near: [6.6, 2.1], far: [10.2, 3.3], bonnet: [1.25, 1.25] },
};
const V = shape(1.862, 2.304, 1.611, 1045);
/** old 1.6 petrol, 75 hp, four gears, rear drive: light, narrow tyres, leans, weak brakes, and the tail comes round early */
const VAZ2106: Profile = {
  id: 'vaz2106', seatX: .34, body: V, ...on(1.212, 1.343), wr: .288, cg: .54,
  torque: pull(116, 55, 2800, 5900), idle: 850, limit: 5900, up: 5000, down: 2000, shiftUp: .4, shiftDown: .25, launch: 1700,
  gears: [3.24, 1.98, 1.29, 1], final: 4.1, efficiency: .87, front: 0, reverse: [3600, 8], brake: 9000, brakeFront: .7,
  grip: [.82, .72, .5], rear: 1.06, stiff: [8, 10.4], hand: .6, calm: 6, lock: .62, lockAt: 10, lockLeast: .034, lockRate: 2.2,
  drag: .5, roll: 150, rollGrass: 400,
  heave: [170, 15], pitching: [115, 12], rolling: [95, 10], dive: .0078, lean: .0118,
  hull: hull(V, [.86, 1.78, .06], .94, .7, [1.2, .5, .85], 1.44, [1.2, -1.27, .75]),
  tops: { bonnet: [.8, .93], roof: 1.44, boot: [-1.5, .95] }, door: [V.hw, .02, .5],
  cam: { near: [6, 1.95], far: [9.4, 3.1], bonnet: [.95, 1.2] }, engine: 'four',
};
const N = shape(2.258, 2.293, 1.9, 1725);
/**
 * Porsche 911 Turbo S: flat six behind the rear axle, 711 hp, eight gears, all wheels. The best of all to drive: quickest, fastest, stops shortest, holds on longest.
 * Factory: 0 to 100 km/h in 2.5 s, 0 to 200 in 8.4 s, 322 km/h. Torque, power and gears are the real ones. `drag` is more than the body alone (0.39) would have:
 * it also stands for the wing and the wheels, so that the car ends at its real top speed.
 */
const PORSCHE911: Profile = {
  id: 'porsche911', seatX: .36, body: N, ...on(1.225, 1.583), wr: .343, back: { track: 1.588, wheelR: .364 }, cg: .46,
  torque: pull(800, 523, 1900, 7600), idle: 800, limit: 7500, up: 6900, down: 3300, shiftUp: .04, shiftDown: .04, launch: 3400,
  gears: [4.89, 3.17, 2.15, 1.56, 1.18, .94, .76, .61], final: 2.79, efficiency: .85, front: .3, reverse: [8000, 10], brake: 27000, brakeFront: .7,
  grip: [1.32, 1.1, .62], rear: 1.16, stiff: [13.2, 17], hand: .66, calm: 11, traction: .97, lock: .6, lockAt: 11.5, lockLeast: .036, lockRate: 3.6,
  drag: .6, roll: 200, rollGrass: 640,
  heave: [350, 31], pitching: [250, 24], rolling: [240, 23], dive: .0032, lean: .0036,
  hull: hull(N, [.62, 2.15, .28], .9, .66, [1.05, .55, .45], 1.29, [1.15, -1.13, .4]),
  tops: { bonnet: [1, .86], roof: 1.3, boot: [-1.6, .98] }, door: [N.hw, -.02, .42],
  cam: { near: [6.1, 1.85], far: [9.6, 3], bonnet: [1.1, 1.08] }, engine: 'flat',
};
const G = shape(2.285, 2.588, 1.984, 2565);
/**
 * Mercedes-AMG G 63: V8 with two turbochargers, 585 hp, nine gears, all wheels, 40 : 60. Very quick straight ahead, but tall and heavy: it leans, dives, takes long to stop
 * and runs wide in bends. Factory: 0 to 100 km/h in 4.4 s, 240 km/h with the AMG Driver's Package. Power, torque and gears are the real ones; grip, brakes and springs are estimates.
 */
const GCLASS: Profile = {
  id: 'gclass', seatX: .4, body: G, ...on(1.445, 1.65), wr: .397, back: { track: 1.65, wheelR: .397 }, cg: .84,
  torque: pull(850, 430, 2400, 7100), idle: 700, limit: 7000, up: 6200, down: 2500, shiftUp: .1, shiftDown: .08, launch: 3000,
  gears: [5.36, 3.25, 2.26, 1.64, 1.22, 1, .87, .72, .61], final: 3.27, efficiency: .92, front: .4, reverse: [11000, 9], brake: 29500, brakeFront: .7,
  grip: [.92, .82, .66], rear: 1.16, stiff: [7.6, 11], hand: .74, calm: 9, traction: .97, lock: .56, lockAt: 10, lockLeast: .032, lockRate: 2.3,
  drag: 1.24, roll: 330, rollGrass: 620,
  heave: [170, 17], pitching: [105, 12.5], rolling: [88, 11], dive: .0082, lean: .0125,
  hull: hull(G, [1.14, 2.2, .15], 1.32, .8, [1.33, .76, 1.6], 1.95, [1.3, -2.28, 6]),
  tops: { bonnet: [.75, 1.27], roof: 1.96, boot: [-2.35, 1.95] }, door: [.87, .02, .93],
  cam: { near: [7, 2.6], far: [10.6, 3.9], bonnet: [1.05, 1.62] }, engine: 'v8',
};
const K = shape(2.23, 2.13, 1.94, 1490);
/** 490 N m at 4800, 420 hp at 7000: it goes on pulling where others change up */
const twelve = (rpm: number) => 490 * (1 - .667 * (rpm / 4800 - 1) ** 2);
/**
 * Kairos V12: an invented car, a two-seater of the 1980s with twelve cylinders before the rear axle, 420 hp, five gears changed by hand, rear drive, 42 : 58.
 * No turbochargers and no traction control: it wants high revs, waits for each change of gear, and too much throttle in a bend brings the tail round.
 * About 5.0 s to 100 km/h and 300 km/h.
 */
const KAIROSV12: Profile = {
  id: 'kairosv12', seatX: .37, body: K, ...on(1.3, 1.6), wr: .318, back: { track: 1.6, wheelR: .336 }, cg: .44, ahead: .42,
  torque: twelve, idle: 950, limit: 7600, up: 7350, down: 3300, shiftUp: .4, shiftDown: .16, launch: 2000,
  gears: [3.1, 2.03, 1.48, 1.14, .9], final: 3.1, efficiency: .82, front: 0, reverse: [5600, 9], brake: 17500, brakeFront: .58,
  grip: [.97, .84, .5], rear: 1.16, stiff: [11.4, 15], hand: .58, calm: 8, lock: .58, lockAt: 11, lockLeast: .035, lockRate: 2.9,
  drag: .409, roll: 200, rollGrass: 620,
  heave: [300, 26], pitching: [205, 19], rolling: [195, 18], dive: .0042, lean: .005,
  hull: hull(K, [.54, 2.2, .235], .92, .68, [.95, .63, .39], 1.11, [1, -.57, 2.3]),
  tops: { bonnet: [.85, .8], roof: 1.12, boot: [-.65, .93] }, door: [K.hw, -.02, .36],
  cam: { near: [6, 1.75], far: [9.5, 2.9], bonnet: [1.15, 1.02] }, engine: 'v12',
};
/** every vehicle that can be driven, by id */
export const PROFILES: Record<string, Profile> = Object.fromEntries([E36, OCTAVIA, COROLLA, BOLT, XC60, MODEL3, SPRINTER, SUPERB, VAZ2106, PORSCHE911, GCLASS, KAIROSV12, ...CYCLES].map(p => [p.id, p]));
export const profile = (id: string): Profile => PROFILES[id] ?? E36;
