// Models of what stands on the airfield: lights, floodlight masts, windsock, glide path, fence. Where they stand: tools/streets/airfield.mjs.
// Sizes are the usual ones of such equipment, not measured in Riga. The front of each is +z, like the street furniture.
import { M, Mesh } from './geom.mjs';

const STEEL = [0.42, 0.43, 0.44];
const DARK = [0.05, 0.052, 0.055];
const YELLOW = [0.62, 0.42, 0.02];
const ORANGE = [0.72, 0.17, 0.02];
const WHITE = [0.72, 0.72, 0.7];
const RED = [0.6, 0.03, 0.02];
const LIGHT = { white: [1, 0.93, 0.78], blue: [0.06, 0.16, 1], green: [0.05, 0.9, 0.3], red: [1, 0.05, 0.03], amber: [1, 0.55, 0.08] };

/** An elevated light on a frangible stem: base plate, yellow stem, body and lens. back: another colour towards -z. */
function edgeLight(colour, back, lod) {
  const m = new Mesh();
  const n = lod ? 4 : 10;
  if (!lod) {
    m.lathe([0, 0, 0], [[0.17, 0], [0.17, 0.025], [0.05, 0.045]], n, DARK, M.METAL);
    m.lathe([0, 0, 0], [[0.024, 0.04], [0.024, 0.2], [0.075, 0.22], [0.085, 0.27]], n, YELLOW, M.METAL);
  } else m.tube([0, 0, 0], [0, 0.25, 0], 0.03, 0.05, 3, YELLOW, M.METAL);
  // from afar the lens is drawn larger than it is: its glare is what one sees of it
  const lens = lod ? [[0.17, 0.26], [0.17, 0.42], [0, 0.56]] : [[0.08, 0.27], [0.078, 0.34], [0.05, 0.4], [0, 0.42]];
  if (!back) m.lathe([0, 0, 0], lens, n, LIGHT[colour], M.LAMP);
  else {
    m.box([-0.09, 0.27, 0], [0.18, 0.15, 0.08], LIGHT[colour], M.LAMP, undefined, 'xXYZ');
    m.box([-0.09, 0.27, -0.08], [0.18, 0.15, 0.08], LIGHT[back], M.LAMP, undefined, 'xXYz');
  }
  return m;
}

/** One of the four boxes of the slope indicator beside a runway. Two show red and two white, as on the right slope. */
function papi(colour, lod) {
  const m = new Mesh();
  if (!lod) for (const x of [-0.5, 0.5]) for (const z of [-0.45, 0.45]) m.tube([x, 0, z], [x, 0.42, z], 0.025, 0.025, 5, STEEL, M.METAL);
  m.box([-0.7, 0.42, -0.6], [1.4, 0.34, 1.2], ORANGE, M.METAL);
  const w = lod ? 1.1 : 0.26;
  for (const x of lod ? [0] : [-0.4, 0, 0.4]) m.box([x - w / 2, 0.5, 0.6], [w, 0.18, 0.02], LIGHT[colour], M.LAMP, undefined, 'xXYZ');
  return m;
}

/** A bar of the approach lights: five lamps, 4 m wide. */
function approachBar(lod) {
  const m = new Mesh();
  m.box([-2.1, 0.3, -0.04], [4.2, 0.07, 0.08], YELLOW, M.METAL);
  for (const x of [-1.6, 0, 1.6]) m.tube([x, 0, 0], [x, 0.32, 0], 0.03, 0.03, lod ? 3 : 6, YELLOW, M.METAL);
  for (let k = -2; k <= 2; k++) m.box([k - 0.1, 0.37, -0.07], [0.2, 0.16, 0.16], LIGHT.white, M.LAMP);
  return m;
}

/** Floodlight mast, 28 m: tapered steel tube, a ring of lamps that look down at the apron on the +z side, a red light on top. */
function mast(lod) {
  const m = new Mesh();
  const n = lod ? 5 : 12;
  const H = 28;
  m.box([-0.7, 0, -0.7], [1.4, 0.25, 1.4], [0.42, 0.41, 0.39], M.STONE);
  m.tube([0, 0.2, 0], [0, H, 0], 0.32, 0.12, n, STEEL, M.METAL);
  if (!lod) m.box([-0.16, 0.9, 0.27], [0.32, 1.1, 0.06], [0.35, 0.36, 0.37], M.METAL);
  m.box([-2.1, H - 0.35, 0.1], [4.2, 0.12, 0.12], STEEL, M.METAL);
  m.box([-2.1, H - 1.25, 0.1], [4.2, 0.12, 0.12], STEEL, M.METAL);
  for (const y of [H - 0.5, H - 1.4])
    for (let k = 0; k < 4; k++) {
      const x = -1.65 + k * 1.1;
      const a = [x - 0.38, y - 0.18, 0.25], b = [x + 0.38, y - 0.18, 0.25], c = [x + 0.38, y + 0.2, 0.62], d = [x - 0.38, y + 0.2, 0.62];
      m.quad(a, b, c, d, null, LIGHT.white, M.LAMP); // the glass looks down and outwards
      const up = p => [p[0], p[1] + 0.12, p[2] - 0.14];
      m.quad(up(b), up(a), up(d), up(c), null, DARK, M.METAL);
      m.quad(b, a, up(a), up(b), null, DARK, M.METAL);
      if (lod) continue;
      m.quad(d, up(d), up(a), a, null, DARK, M.METAL);
      m.quad(up(c), c, b, up(b), null, DARK, M.METAL);
      m.quad(c, up(c), up(d), d, null, DARK, M.METAL);
    }
  m.lathe([0, H, 0], [[0.1, 0], [0.1, 0.22], [0, 0.3]], lod ? 4 : 8, LIGHT.red, M.LAMP);
  return m;
}

/** Windsock on a 6 m pole, half filled, orange and white. */
function windsock(lod) {
  const m = new Mesh();
  const n = lod ? 6 : 14;
  m.tube([0, 0, 0], [0, 6.2, 0], 0.07, 0.045, lod ? 4 : 8, WHITE, M.METAL);
  const at = k => [0, 6.0 - 0.09 * k * k * 0.45, 0.25 + 0.66 * k];
  for (let k = 0; k < 5; k++) {
    const a = at(k), b = at(k + 1), ra = 0.45 - k * 0.062, rb = 0.45 - (k + 1) * 0.062, col = k % 2 ? WHITE : ORANGE;
    m.tube(a, b, ra, rb, n, col, M.PLASTER);
    const s = m.n - 2 * (n + 1); // the inside, seen through its open ends
    for (let j = 0; j < n; j++) m.tri(s + j * 2, s + j * 2 + 3, s + j * 2 + 2), m.tri(s + j * 2, s + j * 2 + 1, s + j * 2 + 3);
  }
  m.lathe([0, 6.2, 0], [[0.06, 0], [0.07, 0.14], [0, 0.2]], 6, LIGHT.red, M.LAMP);
  return m;
}

/** The mast of the glide path, 15 m of lattice with three aerials. */
function glidePath(lod) {
  const m = new Mesh();
  const H = 15, w = 0.3, bays = lod ? 5 : 15;
  for (let k = 0; k < bays; k++) {
    const y = (k * H) / bays, z = ((k + 1) * H) / bays, col = Math.floor(y / 3) % 2 ? WHITE : RED;
    for (const [a, b] of [[-w, -w], [w, -w], [w, w], [-w, w]]) m.tube([a, y, b], [a, z, b], 0.03, 0.03, 3, col, M.METAL);
    const sides = [[-w, -w, w, -w], [w, -w, w, w], [w, w, -w, w], [-w, w, -w, -w]];
    for (const [a, b, c, d] of lod ? [] : sides) m.tube([a, y, b], [c, z, d], 0.014, 0.014, 3, col, M.METAL);
  }
  for (const y of [4.6, 9.2, 13.8]) m.box([-1.6, y, w], [3.2, 0.5, 0.45], WHITE, M.METAL);
  m.lathe([0, H, 0], [[0.08, 0], [0.08, 0.2], [0, 0.26]], 6, LIGHT.red, M.LAMP);
  return m;
}

const MESH = 0.24; // how much of the view the wires of a mesh hide
/** wire mesh between two corners: a sheet of which only a share of the points is drawn, see material 34 in src/scene/model.wgsl; seen from both sides */
function wires(m, x0, y0, x1, y1, z) {
  m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], null, DARK, M.TGLASS, [MESH, 0]);
  m.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], null, DARK, M.TGLASS, [MESH, 0]);
}
/** 3 m of fence along x from 0 to 3, stretched as needed: post, wire mesh 2.4 m high, three strands of barbed wire on an arm that leans outwards (+z). */
function fence(lod) {
  const m = new Mesh();
  if (!lod) {
    m.box([-0.03, 0, -0.03], [0.06, 2.45, 0.06], STEEL, M.METAL, undefined, 'xXzZ');
    m.quad([-0.025, 2.43, -0.02], [0.025, 2.43, -0.02], [0.025, 2.88, 0.36], [-0.025, 2.88, 0.36], null, STEEL, M.METAL);
    m.quad([0.025, 2.43, -0.02], [-0.025, 2.43, -0.02], [-0.025, 2.88, 0.36], [0.025, 2.88, 0.36], null, STEEL, M.METAL);
    m.box([0, 2.38, -0.02], [3, 0.035, 0.035], STEEL, M.METAL, undefined, 'zZY');
    for (let k = 1; k < 4; k++) {
      const y = 2.43 + 0.148 * k, z = -0.02 + 0.125 * k;
      m.tube([0, y, z], [3, y, z], 0.006, 0.006, 3, DARK, M.METAL);
      for (let q = 0; q < 10; q++) {
        const barb = [[0.15, -0.03, 0], [0.19, 0.03, 0], [0.16, 0.02, 0.02]].map(p => [p[0] + q * 0.3, y + p[1], z + p[2]]);
        m.tri(...barb.map(p => m.vert(p, [0, 0, 1], [0, 0], DARK, M.METAL)));
      }
    }
  } else m.quad([-0.04, 0, 0], [0.04, 0, 0], [0.04, 2.9, 0], [-0.04, 2.9, 0], null, STEEL, M.METAL);
  wires(m, 0, 0.03, 3, 2.4, 0);
  return m;
}
/** One leaf of a sliding gate, 4 m along x: frame of steel tube with mesh, on a rail. */
function gate() {
  const m = new Mesh();
  for (const y of [0.12, 1.2, 2.3]) m.box([0, y, -0.035], [4, 0.07, 0.07], YELLOW, M.METAL);
  for (const x of [0, 1.97, 3.93]) m.box([x, 0.12, -0.035], [0.07, 2.2, 0.07], YELLOW, M.METAL);
  wires(m, 0.05, 0.15, 3.95, 2.3, 0);
  return m;
}
/** the hut with the equipment of the glide path */
function hut(lod) {
  const m = new Mesh();
  m.box([-1.6, 0, -1.2], [3.2, 2.6, 2.4], [0.62, 0.62, 0.6], M.PLASTER);
  m.box([-1.7, 2.6, -1.3], [3.4, 0.12, 2.6], ORANGE, M.METAL);
  if (!lod) m.box([-0.45, 0.05, 1.2], [0.9, 2, 0.03], [0.3, 0.32, 0.33], M.METAL, undefined, 'xXYZ');
  return m;
}

const two = f => [f(0), f(1)];
/** name: [versions, how far the finest is drawn, how far anything is] */
const KIT = {
  afEdge: [() => two(l => edgeLight('white', null, l)), 40, 1100],
  afTaxi: [() => two(l => edgeLight('blue', null, l)), 40, 600],
  afThreshold: [() => two(l => edgeLight('green', 'red', l)), 40, 1100],
  afPapiR: [() => two(l => papi('red', l)), 60, 1100],
  afPapiW: [() => two(l => papi('white', l)), 60, 1100],
  afApproach: [() => two(approachBar), 60, 1100],
  afMast: [() => two(mast), 90, 1500],
  afSock: [() => two(windsock), 80, 900],
  afGlide: [() => two(glidePath), 80, 1100],
  afFence: [() => two(fence), 45, 420],
  afGate: [() => [gate()], 400, 400],
  afHut: [() => two(hut), 60, 500],
};
export const AIRFIELD_KINDS = Object.keys(KIT);
export const airfieldModel = k => KIT[k][0]();
/** mask: the wire mesh is drawn point by point, see fsMask in src/scene/model.wgsl */
export const airfieldCfg = k => ({ far: KIT[k][1], max: KIT[k][2], ...(k === 'afFence' || k === 'afGate' ? { mask: true } : {}) });
