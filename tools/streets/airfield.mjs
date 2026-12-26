// Markings of the airfield and what stands on it: lights, signs, masts, fence and gates. Places and shapes come from data/airfield.json (see
// tools/strip/trace-airfield.py),
// the models from tools/airfield-models.mjs. The ground itself: tools/airfield.mjs. Positions along the runway: s metres from its northern end, t
// metres west of its middle.
import { M } from '../geom.mjs';
import { inside } from '../shared.mjs';
import { AIRFIELD as A, AIR_EXT, nearAirfield, onAirfield } from '../airfield.mjs';

const WHITE = [0.95, 0.95, 0.92];
const YELLOW = [0.95, 0.6, 0.03];
const RED = [0.62, 0.05, 0.04];
const BLACK = [0.012, 0.012, 0.013];
const R = A.runway;
const at = (s, t) => [R.a[0] + R.u[0] * s - R.u[1] * (t + R.mid), R.a[1] + R.u[1] * s + R.u[0] * (t + R.mid)];
const SOUTH = Math.atan2(R.u[0], R.u[1]); // the way +z of a model turns to look along the runway to the south

/** Letters and digits as lines on a field 3 wide and 5 high, y downwards. */
const GLYPH = {
  0: ['1020', '2031', '3134', '3425', '2515', '1504', '0401', '0110'],
  1: ['0110', '1015'],
  2: ['0110', '1020', '2031', '3132', '3205', '0535'],
  3: ['0030', '3012', '1222', '2233', '3334', '3425', '2515', '1504'],
  4: ['2003', '0333', '2025'],
  5: ['3000', '0002', '0222', '2233', '3334', '3425', '2505'],
  6: ['2002', '0204', '0415', '1525', '2534', '3433', '3322', '2202'],
  7: ['0030', '3015'],
  8: ['1020', '2031', '3122', '2212', '1201', '0110', '1203', '0304', '0415', '1525', '2534', '3433', '3322'],
  9: ['3313', '1302', '0201', '0110', '1020', '2031', '3133', '3315'],
  A: ['0501', '0110', '1020', '2031', '3135', '0333'],
  B: ['0005', '0020', '2031', '3122', '2202', '2233', '3334', '3425', '2505'],
  C: ['3120', '2010', '1001', '0104', '0415', '1525', '2534'],
  D: ['0005', '0020', '2031', '3134', '3425', '2505'],
  E: ['3000', '0005', '0535', '0222'],
  F: ['3000', '0005', '0222'],
  G: ['3120', '2010', '1001', '0104', '0415', '1525', '2534', '3433', '3323'],
  H: ['0005', '3035', '0333'],
  K: ['0005', '3003', '0235'],
  L: ['0005', '0535'],
  N: ['0500', '0035', '3530'],
  O: ['1020', '2031', '3134', '3425', '2515', '1504', '0401', '0110'],
  P: ['0500', '0020', '2031', '3122', '2202'],
  Q: ['1020', '2031', '3134', '3425', '2515', '1504', '0401', '0110', '2335'],
  R: ['0500', '0020', '2031', '3122', '2202', '1235'],
  S: ['3120', '2010', '1001', '0112', '1222', '2233', '3334', '3425', '2515', '1504'],
  T: ['0020', '1015'],
  V: ['0015', '1530'],
  Y: ['0012', '3012', '1215'],
  '-': ['0333'],
};
/** the lines of a text, each [x0, y0, x1, y1] in units of its height, centred on 0 across and from 0 to 1 downwards */
function textLines(text) {
  const out = [];
  const W = 0.6;
  const STEP = 0.86;
  const x0 = -((text.length - 1) * STEP + W) / 2;
  [...text].forEach((c, k) => {
    for (const q of GLYPH[c] ?? []) {
      const [a, b, d, e] = [...q].map(Number);
      out.push([x0 + k * STEP + a * 0.2, b * 0.2, x0 + k * STEP + d * 0.2, e * 0.2]);
    }
  });
  return out;
}

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs. strip: the band on the ground from markings.mjs */
export function airfield(tile, strip) {
  const { mesh, own, put, smoothH, addSeg, segs, circles, kind, ownLights, job } = tile;
  if (!job.tile || !nearAirfield(...job.core)) return;
  const [cx, cz, cw, ch] = job.core;
  const close = (p, m) => p[0] > cx - m && p[0] < cx + cw + m && p[1] > cz - m && p[1] < cz + ch + m;
  const from = mesh.v.length;
  const band = (a, b, w, col = YELLOW) => {
    const [x0, x1, z0, z1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    if (x0 < cx + cw && x1 > cx && z0 < cz + ch && z1 > cz) strip(a, b, w, col, M.MARKING);
  };
  const line = (l, w, col, dash = 0) => {
    let acc = 0;
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const p = s => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
      if (L < 0.05) continue;
      if (!dash) band(a, b, w, col);
      for (let s = -(acc % (2 * dash)); dash && s < L; s += 2 * dash) {
        const [s0, s1] = [Math.max(0, s), Math.min(L, s + dash)];
        if (s1 - s0 > 0.1) band(p(s0), p(s1), w, col);
      }
      acc += L;
    }
  };
  /** Text on the ground, h high, read by somebody who moves in direction d; p: the middle of its foot. */
  const paint = (text, p, d, h, w, col, narrow = 1) => {
    if (!close(p, h * 3)) return;
    for (const [u0, y0, u1, y1] of textLines(text)) {
      const [x0, x1] = [u0 * narrow, u1 * narrow];
      const q = (x, y) => [p[0] + (d[0] * (1 - y) - d[1] * x) * h, p[1] + (d[1] * (1 - y) + d[0] * x) * h];
      const e = (w / h / 2) * 0.9;
      const L = Math.hypot(x1 - x0, y1 - y0) || 1;
      const [ex, ey] = [((x1 - x0) / L) * e, ((y1 - y0) / L) * e];
      band(q(x0 - ex, y0 - ey), q(x1 + ex, y1 + ey), w, col);
    }
  };

  // ---------- the runway, as measured on the orthophoto; it follows Annex 14 of the ICAO ----------
  const back = [-R.u[0], -R.u[1]];
  for (const t of [-22.1, 22.1]) for (let s = 0; s < R.length; s += 60) band(at(s, t), at(Math.min(R.length, s + 60), t), 0.9, WHITE);
  for (let s = 70; s < 2330; s += 50.03) band(at(s, 0), at(s + 30, 0), 0.9, WHITE);
  for (let s = R.length - 99.4; s > 2360; s -= 51.4) band(at(s, 0), at(s + 30, 0), 0.9, WHITE);
  for (const [s0, dir] of [[0, 1], [R.length, -1]]) {
    const bar = (a, b, t, w) => band(at(s0 + a * dir, t), at(s0 + b * dir, t), w, WHITE);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) bar(7, 37, side * (2.65 + 3.5 * k), 1.8); // threshold
      bar(332.5, 377.5, side * 13.9, 10); // aiming point
      const zone = [[150, 3], [450, 2], [600, 2], [750, 1]]; // touchdown zone
      for (const [s, n] of zone) for (let k = 0; k < n; k++) bar(s, s + 22.5, side * (9.9 + 3.3 * k), 1.8);
    }
  }
  band(at(R.length - 0.5, -25), at(R.length - 0.5, 25), 1.2, WHITE);
  paint('18', at(49.2, 0), R.u, 9, 0.85, WHITE, 0.62);
  paint('36', at(R.length - 49.2, 0), back, 9, 0.85, WHITE, 0.62);
  for (const [x, z] of A.seen.crosses) for (const k of [-3.54, 3.54]) band([x - 3.54, z - k], [x + 3.54, z + k], 1.1); // closed

  // ---------- taxiways and aprons ----------
  for (const l of [...A.yellow, ...A.centre]) line(l, 0.2, YELLOW);
  for (const l of A.ticks) line(l, 0.75, YELLOW);
  for (const l of A.red) line(l, 0.2, RED);
  for (const l of A.white) line(l, 0.15, WHITE);
  for (const l of A.dashed) line(l, 0.15, WHITE, 3);
  for (const [colour, list] of Object.entries(A.panels))
    for (const q of list) {
      const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const [a, b, w] = L(q[0], q[1]) > L(q[1], q[2]) ? [m(q[1], q[2]), m(q[3], q[0]), L(q[1], q[2])] : [m(q[0], q[1]), m(q[2], q[3]), L(q[0], q[1])];
      band(a, b, w, colour === 'red' ? RED : YELLOW);
    }
  for (const [p, e0, e1, d] of A.holds) {
    // runway-holding position, pattern A: two solid lines towards the taxiway, two dashed ones towards the runway
    const off = (e, k) => [e[0] + d[0] * k, e[1] + d[1] * k];
    if (!close(p, 40)) continue;
    for (const k of [-0.9, -0.3]) line([off(e0, k), off(e1, k)], 0.3, YELLOW);
    for (const k of [0.3, 0.9]) line([off(e0, k), off(e1, k)], 0.3, YELLOW, 0.9);
  }
  for (const [p, d, ref] of A.stands) paint(ref, [p[0] + d[0] * 1.2, p[1] + d[1] * 1.2], d, 1.6, 0.22, YELLOW);
  for (const p of A.helipads) {
    if (!close(p, 20)) continue;
    const c = Array.from({ length: 33 }, (_, k) => [p[0] + Math.cos((k * Math.PI) / 16) * p[2], p[1] + Math.sin((k * Math.PI) / 16) * p[2]]);
    line(c, 0.3, WHITE);
    paint('H', [p[0] + back[0] * -1.5, p[1] + back[1] * -1.5], back, 3, 0.4, WHITE);
  }
  for (let k = from; k < mesh.v.length; k += 14) if (mesh.v[k + 11] === M.MARKING) mesh.v[k + 12] = AIR_EXT;

  // ---------- lights ----------
  const thing = (name, p, yaw, r = 0, s) => {
    if (!own(p) || !inside(p, 1)) return false;
    put(name, p[0], smoothH(...p) - 0.02, p[1], yaw, s);
    if (r) circles.push(p[0], p[1], r), kind(circles, 1);
    return true;
  };
  for (let s = -10; s < R.length + 40; s += 60) for (const t of [-31, 31]) thing('afEdge', at(s, t), 0);
  for (let t = -21; t <= 21; t += 3) {
    thing('afThreshold', at(-1.5, t), SOUTH + Math.PI);
    thing('afThreshold', at(R.length + 1.5, t), SOUTH);
  }
  for (const p of A.blue) thing('afTaxi', p, 0);
  for (let k = 1; k <= 10; k++)
    for (const t of k === 10 ? [-12.6, -8.4, -4.2, 0, 4.2, 8.4, 12.6] : [-10.5, 0, 10.5]) {
      thing('afApproach', at(-30 * k, t), SOUTH + Math.PI);
      thing('afApproach', at(R.length + 30 * k, t), SOUTH);
    }
  A.seen.papi.forEach((p, k) => thing(k % 4 < 2 === k < 4 ? 'afPapiW' : 'afPapiR', p, k < 4 ? SOUTH + Math.PI : SOUTH, 0.7));
  A.seen.socks.forEach(p => thing('afSock', p, 0.9, 0.12));
  A.seen.glide.forEach((p, k) => thing('afGlide', p, k ? SOUTH : SOUTH + Math.PI, 0.45));
  A.seen.huts.forEach(p => thing('afHut', p, SOUTH, 1.5));
  for (const [x, z, yaw] of A.masts)
    if (thing('afMast', [x, z], yaw, 0.6)) ownLights.push([x + Math.sin(yaw) * 9, smoothH(x, z) + 11, z + Math.cos(yaw) * 9, 1]);

  // ---------- signs: a box on two feet, lettered in front; behind it is plain ----------
  /** parts: [text, colour of the letters, colour of the ground]; d: where the reader is going */
  const sign = (p, d, parts) => {
    if (!own(p) || !inside(p, 2)) return;
    const y = smoothH(...p);
    const h = 0.55;
    const wide = parts.map(([t]) => t.length * 0.86 * h + 0.35);
    const all = wide.reduce((a, b) => a + b, 0);
    const right = [-d[1], d[0]];
    const P = (x, up, f) => [p[0] + right[0] * x - d[0] * f, y + up, p[1] + right[1] * x - d[1] * f];
    const face = (x0, y0, x1, y1, f, col, mat) => mesh.quad(P(x0, y0, f), P(x1, y0, f), P(x1, y1, f), P(x0, y1, f), null, col, mat);
    const [a, b, lo, hi, t] = [-all / 2, all / 2, 0.35, 1.25, 0.12];
    mesh.quad(P(b, lo, -t), P(a, lo, -t), P(a, hi, -t), P(b, hi, -t), null, BLACK, M.METAL);
    mesh.quad(P(a, hi, t), P(b, hi, t), P(b, hi, -t), P(a, hi, -t), null, BLACK, M.METAL);
    mesh.quad(P(a, lo, -t), P(a, lo, t), P(a, hi, t), P(a, hi, -t), null, BLACK, M.METAL);
    mesh.quad(P(b, lo, t), P(b, lo, -t), P(b, hi, -t), P(b, hi, t), null, BLACK, M.METAL);
    for (const x of [a + 0.25, b - 0.25]) mesh.tube(P(x, 0, 0), P(x, lo, 0), 0.03, 0.03, 5, YELLOW, M.METAL);
    let x = a;
    parts.forEach(([text, ink, ground], k) => {
      face(x, lo, x + wide[k], hi, t, ground, M.SIGN, [0, 1]);
      for (const [x0, y0, x1, y1] of textLines(text)) {
        const c = x + wide[k] / 2;
        const [u0, v0, u1, v1] = [c + x0 * h, 1.08 - y0 * h, c + x1 * h, 1.08 - y1 * h];
        const L = Math.hypot(u1 - u0, v1 - v0) || 1;
        const [ex, ey] = [((u1 - u0) / L) * 0.04, ((v1 - v0) / L) * 0.04];
        mesh.quad(
          P(u0 - ex + ey, v0 - ey - ex, t + 0.01),
          P(u1 + ex + ey, v1 + ey - ex, t + 0.01),
          P(u1 + ex - ey, v1 + ey + ex, t + 0.01),
          P(u0 - ex - ey, v0 - ey + ex, t + 0.01),
          null,
          ink,
          M.SIGN,
          [0, 1],
          [-d[0], 0, -d[1]],
        );
      }
      x += wide[k];
    });
    const [A0, B0] = [P(a, 0, 0), P(b, 0, 0)];
    addSeg([A0[0], A0[2]], [B0[0], B0[2]]);
    kind(segs, 1);
  };
  for (const [p, e0, e1, d, ref] of A.holds)
    for (const e of [e0, e1]) {
      const L = Math.hypot(e[0] - p[0], e[1] - p[1]);
      const k = (L + 11) / L;
      sign([p[0] + (e[0] - p[0]) * k, p[1] + (e[1] - p[1]) * k], d, [[ref, YELLOW, BLACK], ['18-36', WHITE, RED]]);
    }
  for (const [p, d, here, others] of A.signs) sign(p, d, [[here, YELLOW, BLACK], ...others.slice(0, 2).map(o => [o, BLACK, YELLOW])]);

  // ---------- fence and gates ----------
  for (const l of A.fences)
    for (let i = 0; i + 1 < l.length; i++) {
      let [a, b] = [l[i], l[i + 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.1) continue;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (onAirfield([mid[0] - ((b[1] - a[1]) / L) * 3, mid[1] + ((b[0] - a[0]) / L) * 3])) [a, b] = [b, a]; // the barbed wire leans outwards
      const n = Math.max(1, Math.round(L / 3));
      const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let k = 0; k < n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
        if (!own([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) || !inside(p) || !inside(q)) continue;
        put('afFence', p[0], Math.min(smoothH(...p), smoothH(...q)), p[1], yaw, [L / n / 3, 1, 1]);
        addSeg(p, q);
        kind(segs, 1);
      }
    }
  for (const [p, ux, uz, open] of A.gates) {
    if (!own(p)) continue;
    const yaw = Math.atan2(-uz, ux);
    // two leaves that slide apart: shut they fill the 8 m, open they stand behind the fence on both sides
    for (const side of [-1, 1]) {
      const o = open ? (side < 0 ? -8 : 4) : side < 0 ? -4 : 0;
      const k = open ? 0.25 : 0;
      const a = [p[0] + ux * o - uz * k, p[1] + uz * o + ux * k];
      put('afGate', a[0], smoothH(...p), a[1], yaw);
      if (!open) addSeg(a, [a[0] + ux * 4, a[1] + uz * 4]), kind(segs, 1);
    }
  }
}
