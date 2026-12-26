// The finishing touches to a body, for avatars.mjs: eyelids that can close, eyes that can turn, and how much sky each spot sees.
import { dot, unit } from './matrix.mjs';

/** as in people.wgsl: how far a lid moves at most, and how deep an eye is, m */
const LID = 0.012;
const EYE = 0.02;
/** what `t` of a corner has to be, so that the shader reads `share`, from -1 to 1 */
const told = share => (Math.max(-1, Math.min(1, share)) * 127) / 64;
const range = (l, f) => [Math.min(...l.map(f)), Math.max(...l.map(f))];

/** For each point of an avatar: how far it moves when the eyes close, or where it is in the eyeball. `bones`: those of the avatar; `at`: place of a point */
export function eyes(bones, at) {
  const t = new Map();
  for (const side of ['L', 'R']) {
    const bone = name => bones.find(b => b.name === `Bip01 ${side}${name}`);
    const list = (b, least) => [...b.index].map((v, i) => ({ v, p: at(v), w: b.weight[i] })).filter(q => q.w > least);
    const ball = list(bone('Eye'), 0.99);
    const [top, low] = [bone('EyeBlinkTop'), bone('EyeBlinkBottom')].map(b => {
      const most = Math.max(...b.weight);
      return list(b, 0.01).map(q => ({ ...q, w: q.w / most }));
    });
    // the edges of the lids over the middle of the eye
    const [x0, x1] = range(ball, q => q.p[0]);
    const middle = q => Math.abs(q.p[0] - (x0 + x1) / 2) < 0.007 && q.w > 0.75;
    const edge = range(top.filter(middle), q => q.p[1])[0];
    const rim = range(low.filter(middle), q => q.p[1])[1];
    const gap = Math.max(0.003, Math.min(0.0118, edge - rim + 0.0022));
    for (const q of top) t.set(q.v, told((q.w * gap) / LID));
    const [z0, z1] = range(ball, q => q.p[2]);
    // the ball is not whole: its front is as far from the middle as its side
    const z = Math.max(z1 - (x1 - x0) / 2, (z0 + z1) / 2);
    for (const q of ball) t.set(q.v, -told(Math.max(0.01, q.p[2] - z) / EYE));
  }
  return t;
}

const CELL = 0.03;
const REACH = 0.14;
const RAYS = Array.from({ length: 40 }, (_, k) => {
  const y = Math.sqrt((k + 0.5) / 40);
  const a = k * 2.399963;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
/** Darkens corners that lie in a fold, under an arm or in a sleeve: `t` becomes the share of the sky they see, 0 to 1. `reach`: how far something
 *  may be to take light away, m; `tell`: what else to do with that share */
export function hollows(tris, which, reach = REACH, tell = (v, sees) => (v.t = told(sees))) {
  const cells = new Map();
  const cell = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  for (const t of tris) {
    const [a, b, c] = t.v.map(v => v.p);
    t.far = { a, e: b.map((q, r) => q - a[r]), f: c.map((q, r) => q - a[r]) };
    const box = [0, 1, 2].map(r => [Math.min(a[r], b[r], c[r]), Math.max(a[r], b[r], c[r])].map(q => Math.floor(q / CELL)));
    for (let x = box[0][0]; x <= box[0][1]; x++)
      for (let y = box[1][0]; y <= box[1][1]; y++)
        for (let z = box[2][0]; z <= box[2][1]; z++) {
          const k = cell(x, y, z);
          (cells.get(k) ?? cells.set(k, []).get(k)).push(t.far);
        }
  }
  /** how far it is to the next surface in this direction */
  const hit = (o, d) => {
    let best = reach;
    let last = -1;
    for (let s = 0; s < best + CELL; s += CELL / 2) {
      const k = cell(...o.map((q, r) => Math.floor((q + d[r] * s) / CELL)));
      if (k === last) continue;
      last = k;
      for (const { a, e, f } of cells.get(k) ?? []) {
        const hx = d[1] * f[2] - d[2] * f[1];
        const hy = d[2] * f[0] - d[0] * f[2];
        const hz = d[0] * f[1] - d[1] * f[0];
        const det = e[0] * hx + e[1] * hy + e[2] * hz;
        if (Math.abs(det) < 1e-12) continue;
        const [sx, sy, sz] = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
        const u = (sx * hx + sy * hy + sz * hz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * e[2] - sz * e[1];
        const qy = sz * e[0] - sx * e[2];
        const qz = sx * e[1] - sy * e[0];
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const far = (f[0] * qx + f[1] * qy + f[2] * qz) / det;
        if (far > 0.0005 && far < best) best = far;
      }
    }
    return best;
  };
  // a lid is thin: whoever begins far above the eye would look over it
  const above = reach < REACH ? 0.0008 : 0.003;
  const known = new Map();
  for (const t of tris) {
    if (!which(t)) continue;
    for (const v of t.v) {
      const key = [...v.p.map(q => Math.round(q * 1e4)), ...v.n.map(q => Math.round(q * 8))].join();
      let sees = known.get(key);
      if (sees === undefined) {
        const n = unit(v.n);
        const x = unit(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]]);
        const y = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
        const o = v.p.map((q, r) => q + n[r] * above);
        sees = RAYS.reduce((q, [a, b, c]) => q + hit(o, unit(n.map((m, r) => x[r] * a + m * b + y[r] * c))) / reach, 0) / RAYS.length;
        known.set(key, sees);
      }
      tell(v, sees);
    }
  }
}
/** the points at the edge of a net: middles of sides that only one of its triangles has */
export function rims(tris, key) {
  const sides = new Map();
  const name = (a, b) => [key(a.p), key(b.p)].sort().join('|');
  for (const t of tris) for (const k of [0, 1, 2]) sides.set(name(t.v[k], t.v[(k + 1) % 3]), (sides.get(name(t.v[k], t.v[(k + 1) % 3])) ?? 0) + 1);
  return (a, b) => sides.get(name(a, b)) === 1;
}

/** Paints on the front of a cap as if with a projector, in metres from the middle of the head and up. `paint`: colour and how solid, or nothing. */
export function project(p, tris, paint) {
  const { d, size } = p;
  for (const t of tris) {
    if (t.v.some(v => dot(v.n, [0, 0.3, 1]) < 0.2)) continue;
    const [a, b, c] = t.v.map(v => v.uv.map(q => q * size));
    const f = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!f) continue;
    const [x0, x1, y0, y1] = [0, 1].flatMap(r => [Math.floor(Math.min(a[r], b[r], c[r])), Math.ceil(Math.max(a[r], b[r], c[r]))]);
    for (let y = Math.max(0, y0); y <= Math.min(size - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(size - 1, x1); x++) {
        const [X, Y] = [x + 0.5, y + 0.5];
        const u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / f;
        const v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / f;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const at = [0, 1].map(r => t.v[0].p[r] * u + t.v[1].p[r] * v + t.v[2].p[r] * (1 - u - v));
        const [colour, solid] = paint(...at) ?? [];
        if (!solid) continue;
        const o = (y * size + x) * 4;
        for (let r = 0; r < 3; r++) d[o + r] = d[o + r] * (1 - solid) + colour[r] * solid;
      }
  }
}
/** the letters of POLICIJA as lines in a box .56 wide and 1 high, as in people.wgsl */
const P = [[0, 0, 0, 1], [0, 1, 0.54, 1], [0.54, 1, 0.54, 0.46], [0, 0.46, 0.54, 0.46]];
const O = [[0, 0, 0, 1], [0, 1, 0.56, 1], [0.56, 1, 0.56, 0], [0, 0, 0.56, 0]];
const L = [[0, 0, 0, 1], [0, 0, 0.5, 0]];
const I = [[0.28, 0, 0.28, 1]];
const C = [[0, 0, 0, 1], [0, 1, 0.54, 1], [0, 0, 0.54, 0]];
const J = [[0.5, 0, 0.5, 1], [0, 0, 0.5, 0], [0, 0, 0, 0.26]];
const A = [[0, 0, 0.29, 1], [0.29, 1, 0.58, 0], [0.12, 0.32, 0.46, 0.32]];
const WORD = [P, O, L, I, C, I, J, A];
const step = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
/** the word with its middle at x, y; h: height of its letters, m */
export const word = (x0, y0, h) => (x, y) => {
  const q = (x - x0) / h + 3.36;
  const n = Math.floor(q / 0.84);
  const v = (y - y0) / h + 0.5;
  if (n < 0 || n > 7 || Math.abs(v - 0.5) > 0.7) return null;
  const u = q - n * 0.84 - 0.14;
  const far = Math.min(
    ...WORD[n].map(([ax, ay, bx, by]) => {
      const [dx, dy] = [bx - ax, by - ay];
      const s = step(0, 1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy));
      return Math.hypot(u - ax - dx * s, v - ay - dy * s);
    }),
  );
  return [[214, 217, 220], 1 - step(0.075, 0.125, far)];
};
/** the badge of the police: a silver star with eight points and a red shield in a golden ring; r: its size, m */
export const badge = (x0, y0, r) => (x, y) => {
  const [u, v] = [x - x0, y - y0];
  const turn = Math.abs((((Math.atan2(u, v) / (Math.PI / 4) + 0.5) % 1) + 1) % 1 - 0.5);
  const a = turn * 2;
  const d = Math.hypot(u, v);
  // the straight side between a point of the star and the notch beside it
  const notch = 0.66;
  const [nx, ny] = [notch * Math.sin(Math.PI / 8), notch * Math.cos(Math.PI / 8)];
  const w = (turn * Math.PI) / 4;
  const edge = (r * nx) / (nx * Math.cos(w) + (1 - ny) * Math.sin(w));
  const solid = 1 - step(-0.0005, 0.0005, d - edge);
  const pale = 150 + 75 * (1 - a) * step(0, r, d) + 20 * (v / r);
  return [d < r * 0.3 ? [118, 18, 34] : d < r * 0.38 ? [196, 160, 78] : [pale, pale + 2, pale + 5], solid];
};
