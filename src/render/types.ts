// What the renderer is told, and the shapes and numbers that its files share.
import type { Text } from '../language';
import type { M4, V3 } from '../math';
import type { Group } from './sorted';
export interface Mood {
  name: Text;
  sun: V3;
  sunI: number;
  sunCol: V3;
  shadow: number;
  zenith: V3;
  cloud: number;
  horizon: V3;
  haze: number;
  glow: V3;
  stars: number;
  /** direction to the moon, and its brightness */ moon: V3;
  moonI: number;
  /** brightness of a clear sky above the horizon */ level: number;
  /** how far the clouds have closed: 0 heaps in the sun, 1 a grey cover */ closed: number;
  wet: number;
  /** how hard it rains, 0 to 1 */ rain: number;
  lamps: number;
  lit: number;
  /** how much the light of a covered sky is shaded by what stands around, 0 to 1; only without sun */ dome: number;
  exposure: number;
  /** how much the light of the sky on the ground is raised, 1 for not at all */ fill: number;
  contrast?: number;
  colour?: number;
}
export interface View {
  eye: V3;
  at: V3;
  fov: number;
  roll?: number;
  /** how much the lens flares in the sun, 0 to 1 */ lens?: number;
}
export interface CarState {
  mats: M4[];
  pos: V3;
  yaw: number;
  lights: number;
  brake: number;
  reverse: number;
  time: number;
  /** where the player is */ focus: V3;
  /** somebody sits in it */ own: boolean;
}
/** how much the lens flares unless the view says otherwise */
export const LENS = 0.6;
export const HDR: GPUTextureFormat = 'rgba16float',
  D: GPUTextureFormat = 'depth32float',
  SH = 2048,
  CARS =
    27 * 5 +
    27 * 2 +
    16 * 7 +
    20 * 7 +
    8 * 11 +
    8 * 6 +
    24 *
      2 /* moving parts of other cars (5 each: twenty in traffic, six left behind, one driven, and two doors on each, because their windows are clear) the nearest parked cars (7 each: sixteen, see game/nearcars.ts) couriers (a bicycle and a box, 7 each) trams (11 each, see trams.ts) and bicycles (6 each, see cycle/bikes.ts), and two callipers on each Porsche, see axles.ts, at most; dynPrev in common.wgsl has 6 more */,
  NEAR = 8 /* of them, those that darken and light the road */,
  DYN =
    7 +
    CARS /* places kept for things that move: 0 is the city, 1 to 6 the player's car, then the body and the wheels, or other moving parts, of each other car */,
  OWN = 7 + DYN - 1 /* matrices at the start of the uniforms */,
  BEACONS = 4 /* police cars with flashing lamps, at most */,
  FU = 16 * 4 * OWN + 16 * (20 + NEAR * 2 + BEACONS + 5),
  INST = 64,
  DROPS = 16000 /* in the heaviest rain */,
  SPLASHES = 2200,
  STREAK = 1 / 32;
/** indices stored as differences to the one three places earlier */
export const undo = (b: Uint8Array) => {
  const o = new Uint32Array(b.slice().buffer);
  for (let i = 3; i < o.length; i++) o[i] = (o[i] + o[i - 3]) >>> 0;
  return o;
};
/** `wood`: how many of a tree's indices are solid wood, which comes first; `half`: how many after them are every second spray of leaves */
export interface Lod {
  i0: number;
  v0: number;
  n: number;
  wood: number;
  half: number;
}
/** metres up to which trees have full and middle detail */
export const TREE = [38, 150];
/** metres over which a tree passes from one detail to the next, leaf by leaf: both are drawn there, see fsTwig in scene/model.wgsl */
export const BLEND = 7;
/** a model and how it is drawn: full detail up to `far` metres, middle up to `mid`, simplest up to `max`; `facing` models lie flat on a wall and cannot be seen from behind it */
export interface Kind {
  name: string;
  lods: Lod[];
  far: number;
  mid: number;
  max: number;
  mask: boolean;
  tree: boolean;
  shadow: boolean;
  /** a vehicle with windows one can look through, see fsMask in scene/model.wgsl */ clear: boolean;
  trim?: boolean;
  facing: boolean;
  pipe: string;
  pick: Uint32Array[];
  got: number[];
  /** how many are loaded */ n: number;
  /** its finest version is not here yet */ rough: boolean;
}
/** geometry of one tile, or of a region of simple tiles, and the number under which its position is stored */
export interface Part extends Geometry {
  at: number;
}
/** signs: the designs it shows */
export interface Geometry {
  v: GPUBuffer;
  i: GPUBuffer;
  signs: string[];
}
/** a 43 m square of the city: its piece of the city mesh, the models standing in it as [kind, first, number], and whether buildings in front hid all of it when last asked */
export interface Cell {
  a: number[];
  b: number[];
  runs: number[][];
  mesh?: number[];
  /** its mesh by material, see sorted.ts */ groups?: Group[];
  hidden: boolean;
  /** the simple version of a tile that is also loaded in full: only the mirror image shows it */ spare?: boolean;
  /** of a tile that the mirror image shows in its simple version now */ plain?: boolean;
  part: Part;
  /** its number among the boxes that are asked for */ id: number;
}
/** the first numbers in the list of placed models: 0 stands still at the origin, up to DYN are the cars, then the 36 loaded tiles and the rim, then tiles in the distance */
export const TILES = DYN,
  DIST = TILES + 37,
  FARS = 1200,
  /** questions about hidden squares that a graphics card takes at once; squares beyond that count as seen */
  QUERIES = 4096,
  MODELS = DIST + FARS;
export interface Draw {
  k: Kind;
  l: Lod;
  at: number;
  n: number;
}
