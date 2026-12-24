import type { V3 } from './math';
/**
 * How each vehicle drives: one row per model. Change a number here and only that model changes.
 * Metres, kilograms, seconds, newtons, radians. +x is the vehicle's left, +z forwards; the origin is on the road midway between the axles.
 */
export interface Shape { /** half width, half length, and how far the middle of the body lies in front of the middle of the axles */ hw: number; hl: number; zc: number; mass: number; /** resistance to turning */ iz: number }
/** a part of the body as flat faces: outward direction (up, forwards) and distance */
export interface Hull { hw: number; faces: number[][] }
export type EngineKind = 'six' | 'four' | 'diesel' | 'electric';
export interface Profile {
  /** as in SPEC of tools/traffic; 'e36' has a model of its own */ id: string; body: Shape;
  /** from the origin to the front and rear axle, half the track, wheel radius, height of the centre of mass */ a: number; b: number; tr: number; wr: number; cg: number;
  /** torque (N m) at rpm; revs at rest and at most, to change up and down at, seconds each change takes, extra revs when pulling away */ torque: (rpm: number) => number; idle: number; limit: number; up: number; down: number; shiftUp: number; shiftDown: number; launch: number;
  /** one gear is enough for an electric car */ gears: number[]; final: number; efficiency: number; /** share of the drive that reaches the front wheels */ front: number; /** force and top speed backwards */ reverse: [number, number];
  /** force of the brakes, and their share in front */ brake: number; brakeFront: number;
  /** grip on asphalt, setts, grass */ grip: V3; /** the rear tyres against the front ones */ rear: number; /** how sharply the tyres answer, front and rear */ stiff: [number, number]; /** sideways grip the rear tyres keep under the handbrake */ hand: number; /** how fast a slide is calmed, per second */ calm: number;
  /** steering: largest angle, speed at which it has halved, least angle, how fast it turns */ lock: number; lockAt: number; lockLeast: number; lockRate: number;
  /** air, rolling on a road, rolling on grass */ drag: number; roll: number; rollGrass: number;
  /** what the ground's slope is divided by: along and across; and for the lean of the body */ along: number; across: number; pitchSpan: number; rollSpan: number;
  /** spring and damping of height, pitch and roll; how much it dives and leans */ heave: [number, number]; pitching: [number, number]; rolling: [number, number]; dive: number; lean: number;
  /** the body as people hit it; bonnet, roof and boot heights for things that fall on it: [in front of z, height], roof, [behind z, height] */ hull: Hull[]; tops: { bonnet: [number, number]; roof: number; boot: [number, number] };
  /** where the driver's seat is, on the left side: x of the outside of the door, z of the seat, height of the seat */ door: V3;
  /** camera: distance and height near and far, then forwards and up on the bonnet */ cam: { near: [number, number]; far: [number, number]; bonnet: [number, number] };
  engine: EngineKind;
}
export const face = (ny: number, nz: number, y: number, z: number) => { const l = Math.hypot(ny, nz); return [ny / l, nz / l, (ny * y + nz * z) / l]; };
const B: Shape = { hw: .85, hl: 2.217, zc: -.127 /* the body reaches further behind the axles than in front */, mass: 1450, iz: 2300 };
export const E36: Profile = {
  id: 'e36', body: B, a: 1.35, b: 1.35, tr: .712, wr: .316, cg: .5,
  torque: rpm => 330 * (.62 + .38 * Math.sin(Math.min(1, Math.max(.1, rpm / 6500)) * 2.6)), idle: 900, limit: 6800, up: 5900, down: 2100, shiftUp: .22, shiftDown: .12, launch: 1500,
  gears: [3.7, 2.3, 1.62, 1.24, 1, .82], final: 3.6, efficiency: .88, front: .35, reverse: [5200, 9], brake: 14500, brakeFront: .62,
  grip: [.98, .85, .57], rear: 1.07, stiff: [10.5, 13], hand: .6, calm: 6, lock: .62, lockAt: 11, lockLeast: .035, lockRate: 3, drag: .42, roll: 190, rollGrass: 520,
  along: 5.4, across: 2.85, pitchSpan: 2.7, rollSpan: 1.42, heave: [260, 24], pitching: [170, 17], rolling: [150, 15], dive: .0055, lean: .0075,
  hull: [{ hw: B.hw, faces: [face(0, 1, 0, B.hl + B.zc), face(0, -1, 0, -(B.hl - B.zc)), face(1, .16, .72, B.hl + B.zc - .05), face(1, 0, .98, 0), face(-1, 0, .2, 0)] }, { hw: .7, faces: [face(.86, .5, .95, .93), face(1, 0, 1.36, 0), face(.8, -.6, 1.33, -1.02), face(-1, 0, .6, 0)] }],
  tops: { bonnet: [.9, .85], roof: 1.38, boot: [-1.5, .95] }, door: [.85, .1, .5], cam: { near: [6.1, 1.95], far: [9.5, 3.1], bonnet: [1.15, 1.2] }, engine: 'six',
};
/** every vehicle that can be driven, by id */
export const PROFILES: Record<string, Profile> = { e36: E36 };
export const profile = (id: string): Profile => PROFILES[id] ?? E36;
