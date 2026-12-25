// The shapes of the birds, in metres: a pigeon, a gull and a loose feather, made in code. They stand on y = 0 and look along z; x is their left side.
// A bird is one mesh with its wings twice, folded and spread; birds.wgsl shows one or the other and moves head, wings, tail and legs.
import { mix, type V3 } from './math';

export const PIGEON = 0,
  GULL = 1,
  FEATHER = 2,
  KINDS = 3,
  BIRD_LODS = 3;
/** what moves together, the same in birds.wgsl. TRUNK bends towards the head by the second number of a corner, WING at the wrist */
const TRUNK = 0,
  TAIL = 1,
  FOLDED = 2,
  WING = 3,
  LEG = 4,
  LOOSE = 5;
/** how it is painted, the same in birds.wgsl */
const BODY = 0,
  COVER = 1,
  FLIGHT = 2,
  FAN = 3,
  BILL = 4,
  SHANK = 5,
  EYE = 6,
  DOWN = 7;

/** along the back from tail to face: z, y, half width, half height, and how far it follows the head */
type Ring = [z: number, y: number, w: number, h: number, head: number];
/** along a wing from shoulder to tip: share of the span, front edge z, rear edge z, both from the shoulder */
type Rib = [s: number, front: number, rear: number];
interface Shape {
  trunk: Ring[];
  /** z, y, half width, half height */ bill: Ring[];
  eye: V3;
  eyeR: number;
  /** x, z, y, half thickness, half height, from the shoulder to the tip */ folded: [number, number, number, number, number][];
  shoulder: V3;
  span: number;
  ribs: Rib[];
  /** front z and y, rear z and y, half width in front and behind */ tail: [number, number, number, number, number, number];
  hip: V3;
  knee: number;
  shank: number;
  toe: number;
  webbed: boolean;
}

/** what the game must know about a bird: height of its middle, round which it turns, its reach on the ground, and how deep it floats */
export const SIZES = [
  { middle: 0.135, r: 0.1, draught: 0.09 },
  { middle: 0.22, r: 0.15, draught: 0.175 },
];
/** where a wing bends, as a share of its span; the same in birds.wgsl */ const WRIST = 0.42;

const SHAPES: Shape[] = [
  {
    trunk: [
      [-0.127, 0.112, 0.01, 0.006, 0],
      [-0.1, 0.116, 0.026, 0.02, 0],
      [-0.06, 0.124, 0.042, 0.037, 0],
      [-0.015, 0.132, 0.052, 0.048, 0],
      [0.03, 0.144, 0.052, 0.05, 0],
      [0.062, 0.163, 0.044, 0.044, 0.08],
      [0.079, 0.188, 0.031, 0.033, 0.35],
      [0.085, 0.213, 0.0225, 0.025, 0.7],
      [0.09, 0.235, 0.019, 0.021, 1],
      [0.099, 0.251, 0.0188, 0.0205, 1],
      [0.111, 0.258, 0.0165, 0.0165, 1],
      [0.121, 0.258, 0.0105, 0.01, 1],
      [0.126, 0.257, 0.004, 0.004, 1],
    ],
    bill: [
      [0.118, 0.257, 0.0055, 0.0055, 1],
      [0.127, 0.256, 0.005, 0.005, 1],
      [0.134, 0.2535, 0.0032, 0.0034, 1],
      [0.141, 0.2505, 0.0026, 0.0028, 1],
      [0.145, 0.2475, 0.0008, 0.0008, 1],
    ],
    eye: [0.0163, 0.2615, 0.1075],
    eyeR: 0.0042,
    folded: [
      [0.036, 0.056, 0.152, 0.004, 0.012],
      [0.047, 0.03, 0.147, 0.0085, 0.03],
      [0.05, -0.01, 0.14, 0.0085, 0.035],
      [0.044, -0.055, 0.132, 0.0075, 0.03],
      [0.032, -0.1, 0.123, 0.006, 0.019],
      [0.019, -0.14, 0.114, 0.004, 0.01],
      [0.01, -0.17, 0.108, 0.0015, 0.003],
    ],
    shoulder: [0.034, 0.158, 0.032],
    span: 0.31,
    ribs: [
      [0, 0.012, -0.108],
      [0.2, 0.03, -0.11],
      [0.42, 0.042, -0.108],
      [0.62, 0.024, -0.112],
      [0.82, -0.016, -0.116],
      [0.94, -0.056, -0.12],
      [1, -0.092, -0.116],
    ],
    tail: [-0.1, 0.116, -0.2, 0.1, 0.022, 0.03],
    hip: [0.021, 0.1, -0.006],
    knee: 0.055,
    shank: 0.0032,
    toe: 0.027,
    webbed: false,
  },
  {
    trunk: [
      [-0.178, 0.205, 0.01, 0.007, 0],
      [-0.135, 0.208, 0.034, 0.028, 0],
      [-0.075, 0.213, 0.056, 0.05, 0],
      [0, 0.22, 0.066, 0.061, 0],
      [0.06, 0.236, 0.061, 0.058, 0],
      [0.1, 0.26, 0.047, 0.048, 0.1],
      [0.119, 0.289, 0.035, 0.038, 0.4],
      [0.127, 0.317, 0.029, 0.032, 0.75],
      [0.135, 0.342, 0.027, 0.029, 1],
      [0.149, 0.36, 0.027, 0.028, 1],
      [0.168, 0.366, 0.023, 0.022, 1],
      [0.183, 0.364, 0.0135, 0.013, 1],
      [0.19, 0.362, 0.006, 0.006, 1],
    ],
    bill: [
      [0.179, 0.363, 0.0085, 0.0095, 1],
      [0.196, 0.361, 0.0062, 0.0085, 1],
      [0.214, 0.358, 0.005, 0.0082, 1],
      [0.226, 0.354, 0.004, 0.0068, 1],
      [0.233, 0.347, 0.0012, 0.002, 1],
    ],
    eye: [0.0232, 0.3705, 0.1625],
    eyeR: 0.0052,
    folded: [
      [0.048, 0.085, 0.249, 0.005, 0.014],
      [0.06, 0.05, 0.243, 0.0105, 0.036],
      [0.064, -0.01, 0.233, 0.0105, 0.043],
      [0.056, -0.075, 0.223, 0.0095, 0.036],
      [0.04, -0.14, 0.215, 0.0075, 0.023],
      [0.022, -0.21, 0.21, 0.005, 0.012],
      [0.008, -0.275, 0.207, 0.0015, 0.003],
    ],
    shoulder: [0.042, 0.252, 0.05],
    span: 0.63,
    ribs: [
      [0, 0.016, -0.15],
      [0.2, 0.052, -0.135],
      [0.42, 0.085, -0.1],
      [0.6, 0.06, -0.096],
      [0.78, 0.012, -0.108],
      [0.92, -0.05, -0.128],
      [1, -0.112, -0.137],
    ],
    tail: [-0.14, 0.209, -0.262, 0.194, 0.03, 0.042],
    hip: [0.026, 0.165, -0.004],
    knee: 0.1,
    shank: 0.0045,
    toe: 0.046,
    webbed: true,
  },
];

/** Collects corners and triangles, and works out the normals from the triangles around each corner. */
class Clay {
  p: number[] = [];
  uv: number[] = [];
  e: number[] = [];
  i: number[] = [];
  constructor(private kind: number) {}
  corner(at: V3, u: number, v: number, part: number, weight: number, paint: number) {
    this.p.push(...at);
    this.uv.push(u, v);
    this.e.push(part, Math.round(weight * 255), this.kind, paint);
    return this.p.length / 3 - 1;
  }
  /** joins rows of n corners each */
  rows(first: number, rows: number, n: number, flip = false) {
    for (let r = 0; r + 1 < rows; r++)
      for (let k = 0; k + 1 < n; k++) {
        const a = first + r * n + k,
          b = a + n;
        if (flip) this.i.push(a, b, a + 1, a + 1, b, b + 1);
        else this.i.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  /** Corners as the graphics card reads them, 32 bytes each: place, normal, u v, colour (unused), and part, weight, kind, paint. */
  done() {
    const n = this.p.length / 3,
      N = new Float32Array(n * 3),
      P = this.p;
    for (let t = 0; t < this.i.length; t += 3) {
      const [a, b, c] = [this.i[t] * 3, this.i[t + 1] * 3, this.i[t + 2] * 3],
        [ux, uy, uz] = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]],
        [vx, vy, vz] = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]],
        /* the triangles run clockwise seen from outside */ q = [uz * vy - uy * vz, ux * vz - uz * vx, uy * vx - ux * vy];
      for (const o of [a, b, c]) for (let k = 0; k < 3; k++) N[o + k] += q[k];
    }
    this.weld(N);
    const v = new Float32Array(n * 8),
      s = new Int8Array(v.buffer),
      u = new Uint8Array(v.buffer);
    for (let k = 0; k < n; k++) {
      const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1;
      v.set(P.slice(k * 3, k * 3 + 3), k * 8);
      for (let j = 0; j < 3; j++) s[k * 32 + 12 + j] = Math.round((N[k * 3 + j] / l) * 127);
      v.set([this.uv[k * 2], this.uv[k * 2 + 1]], k * 8 + 4);
      u.fill(255, k * 32 + 24, k * 32 + 28);
      u.set(this.e.slice(k * 4, k * 4 + 4), k * 32 + 28);
    }
    return { v, i: new Uint32Array(this.i) };
  }
  /** Corners in the same place with the same paint share a normal, so that the seam along a round body does not show. */
  private weld(N: Float32Array) {
    const at = new Map<string, number[]>();
    for (let k = 0; k * 3 < this.p.length; k++) {
      const key = `${this.p.slice(k * 3, k * 3 + 3).map(q => Math.round(q * 1e5))},${this.e[k * 4 + 3]}`,
        l = at.get(key);
      if (l) l.push(k);
      else at.set(key, [k]);
    }
    for (const l of at.values()) {
      if (l.length < 2) continue;
      for (let j = 0; j < 3; j++) {
        const sum = l.reduce((s, k) => s + N[k * 3 + j], 0);
        for (const k of l) N[k * 3 + j] = sum;
      }
    }
  }
}

/** a point on a smooth line through the given ones, t from 0 to 1 */
function along<T extends number[]>(l: T[], t: number): T {
  const f = t * (l.length - 1),
    k = Math.min(l.length - 2, Math.floor(f)),
    u = f - k,
    [a, b, c, d] = [l[Math.max(0, k - 1)], l[k], l[k + 1], l[Math.min(l.length - 1, k + 2)]];
  return b.map(
    (_, j) => b[j] + 0.5 * u * (c[j] - a[j] + u * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + u * (3 * (b[j] - c[j]) + d[j] - a[j]))),
  ) as T;
}

/** A round body along a line in the middle plane of the bird. u runs from 0 on top to 1 below on both sides, v from the first ring to the last. */
function tube(m: Clay, line: Ring[], rings: number, sides: number, part: number, paint: number, x = 0) {
  const first = m.p.length / 3;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings,
      [z, y, w, h, head] = along(line, t),
      [a, b] = [along(line, Math.max(0, t - 0.01)), along(line, Math.min(1, t + 0.01))],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      [dz, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let k = 0; k <= sides; k++) {
      const q = (k / sides) * 2 * Math.PI,
        up = Math.cos(q) * Math.max(h, 0.0003),
        out = Math.sin(q) * Math.max(w, 0.0003);
      m.corner([x + out, y + up * dz, z - up * dy], Math.abs((k / sides) * 2 - 1) * -1 + 1, t, part, Math.min(1, Math.max(0, head)), paint);
    }
  }
  m.rows(first, rings + 1, sides + 1);
}

function bird(kind: number, lod: number) {
  const S = SHAPES[kind],
    m = new Clay(kind),
    [rings, sides] = [
      [28, 18],
      [14, 10],
      [8, 6],
    ][lod];
  tube(m, S.trunk, rings, sides, TRUNK, BODY);
  tube(m, S.bill, [6, 4, 2][lod], [10, 6, 4][lod], TRUNK, BILL);
  for (const side of [1, -1]) {
    if (lod < 2) eye(m, S, side, lod ? 6 : 12, lod ? 2 : 4);
    folded(m, S, side, [16, 9, 5][lod], [10, 6, 4][lod]);
    spread(m, S, side, [18, 10, 5][lod], [6, 3, 2][lod]);
    leg(m, S, side, lod);
  }
  const [z0, y0, z1, y1, w0, w1] = S.tail,
    first = m.p.length / 3,
    n = [12, 6, 2][lod];
  for (let r = 0; r <= 4; r++)
    for (let k = 0; k <= n; k++) {
      const t = r / 4,
        s = (k / n) * 2 - 1,
        w = mix(w0, w1, t);
      m.corner([s * w, mix(y0, y1, t) - s * s * 0.006, mix(z0, z1, t) + s * s * t * 0.008], s * 0.5 + 0.5, t, TAIL, t, FAN);
    }
  m.rows(first, 5, n + 1, true);
  return m.done();
}

function eye(m: Clay, S: Shape, side: number, n: number, rings: number) {
  const first = m.p.length / 3,
    [x, y, z] = S.eye;
  for (let r = 0; r <= rings; r++)
    for (let k = 0; k <= n; k++) {
      const a = (r / rings) * 1.45,
        q = (k / n) * 2 * Math.PI,
        o = Math.sin(a) * S.eyeR;
      m.corner([side * (x + Math.cos(a) * S.eyeR * 0.55), y + Math.sin(q) * o, z + Math.cos(q) * o], r / rings, k / n, TRUNK, 1, EYE);
    }
  m.rows(first, rings + 1, n + 1, side > 0);
}

/** A folded wing: a thin shell along the side. u runs from its upper edge to the lower one, v from the shoulder to the tip. */
function folded(m: Clay, S: Shape, side: number, rings: number, sides: number) {
  const first = m.p.length / 3;
  for (let r = 0; r <= rings; r++) {
    const [x, z, y, w, h] = along(S.folded, r / rings);
    for (let k = 0; k <= sides; k++) {
      const q = (k / sides) * 2 * Math.PI,
        up = Math.cos(q);
      // leaning inwards at the top, as the back is round
      m.corner([side * (x + Math.sin(q) * w - Math.max(0, up) * h * 0.42), y + up * h, z - (1 - up) * h * 0.12], (1 - up) / 2, r / rings, FOLDED, 0, COVER);
    }
  }
  m.rows(first, rings + 1, sides + 1, side > 0);
}

/** A spread wing: a curved sheet. u runs from the shoulder to the tip, v from the front edge to the rear one. */
function spread(m: Clay, S: Shape, side: number, spans: number, chords: number) {
  const first = m.p.length / 3,
    [x, y, z] = S.shoulder;
  for (let r = 0; r <= spans; r++) {
    const s = r / spans,
      k = Math.min(S.ribs.length - 2, Math.max(0, S.ribs.findIndex(q => q[0] >= s) - 1)),
      [a, b] = [S.ribs[k], S.ribs[k + 1]],
      f = (s - a[0]) / (b[0] - a[0]),
      front = mix(a[1], b[1], f),
      rear = mix(a[2], b[2], f),
      /* the hand bends as one, the elbow side stays */ hand = Math.min(1, Math.max(0, (s - WRIST + 0.05) / 0.1));
    for (let c = 0; c <= chords; c++) {
      const v = c / chords,
        /* the ends of the flight feathers show as steps along the rear edge */ notch = c === chords && r % 2 && r < spans ? (s > WRIST ? 0.09 : 0.04) : 0,
        curve = Math.sin(Math.PI * Math.min(1, v * 1.25 + 0.1)) * (rear - front) * -0.1;
      m.corner([side * (x + s * S.span), y + curve * (1 - s * 0.6), z + mix(front, rear, v * (1 - notch))], s, v, WING, hand, FLIGHT);
    }
  }
  m.rows(first, spans + 1, chords + 1, side < 0);
}

function leg(m: Clay, S: Shape, side: number, lod: number) {
  const [x, y, z] = S.hip,
    n = [8, 5, 3][lod],
    /** a round rod from a to b */ rod = (a: V3, b: V3, ra: number, rb: number, paint: number) => {
      const first = m.p.length / 3,
        flat = Math.abs(b[1] - a[1]) < Math.abs(b[2] - a[2]) + Math.abs(b[0] - a[0]);
      for (const [p, r, v] of [
        [a, ra, 0],
        [b, rb, 1],
      ] as const)
        for (let k = 0; k <= n; k++) {
          const q = (k / n) * 2 * Math.PI,
            [c, s] = [Math.cos(q) * r, Math.sin(q) * r],
            /* across the toe, whichever way it points */ l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
          m.corner(
            flat ? [p[0] + (c * (b[2] - a[2])) / l, p[1] + s, p[2] - (c * (b[0] - a[0])) / l] : [p[0] + c, p[1], p[2] + s],
            /* the feathers of the thigh are those of the belly */ paint === BODY ? 0.5 : k / n,
            paint === BODY ? 0.36 : v,
            LEG,
            0,
            paint,
          );
        }
      m.rows(first, 2, n + 1, true);
    },
    X = side * x;
  rod([X, y + 0.012, z], [X, S.knee, z + 0.004], S.shank * 4.4, S.shank * 1.5, BODY);
  rod([X, S.knee + 0.004, z + 0.004], [X, S.shank, z], S.shank, S.shank * 0.85, SHANK);
  if (lod > 1) return;
  const tips = [-0.55, 0, 0.55].map((a): V3 => [X + Math.sin(a) * S.toe, S.shank * 0.4, z + Math.cos(a) * S.toe * (a ? 0.92 : 1.05)]);
  for (const t of tips) rod([X, S.shank * 0.9, z], t, S.shank * 0.85, S.shank * 0.35, SHANK);
  rod([X, S.shank * 0.9, z], [X - side * 0.002, S.shank * 0.5, z - S.toe * 0.45], S.shank * 0.8, S.shank * 0.35, SHANK);
  if (!S.webbed) return;
  const c = m.corner([X, S.shank * 0.8, z], 0.5, 0, LEG, 0, SHANK),
    k = tips.map(t => m.corner(t, 0.5, 1, LEG, 0, SHANK));
  m.i.push(c, k[0], k[1], c, k[1], k[2]);
}

function feather(lod: number) {
  const m = new Clay(FEATHER),
    n = [6, 4, 2][lod];
  for (let r = 0; r <= n; r++) {
    const t = r / n,
      w = 0.011 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7;
    for (const s of [-1, 0, 1]) m.corner([s * w, 0.012 * t * t - Math.abs(s) * 0.002, (t - 0.5) * 0.07], s * 0.5 + 0.5, t, LOOSE, 0, DOWN);
  }
  m.rows(0, n + 1, 3);
  return m.done();
}

export const birdMesh = (kind: number, lod: number) => (kind === FEATHER ? feather(lod) : bird(kind, lod));
