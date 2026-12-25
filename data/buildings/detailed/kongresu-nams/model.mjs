// Riga Congress Centre (Rīgas Kongresu nams), Krišjāņa Valdemāra iela 5 in Kronvalda parks, built as the House of Political Education, 1982, architects Juris
//   Gertmanis and others.
// Blocks with rounded corners, clad in narrow upright slabs of pink dolomite, with upright strips of windows and dark copper sheet between ribs.
// Measured: plan from the OpenStreetMap outline; heights of the five parts from the 3D model of the city of Riga (scan of 2022): 14.9 m along the square,
//   18.5 m foyer block, 17.3, 14.5 and 11.1 m;
//   levels of the two flights of steps from the laser scan of 2016.
// By eye from open photographs (data/photo-credits.json): the front on the square (17 + 12 + 5 strips of windows, framed windows at its ends, entrance), the
//   south-eastern front (12 strips, side entrance).
// By eye from photographs on https://neighborhood.lv/en/real-estate/rigas-congress-hall-riflemens-house/, looked at only: glass towards the canal, plain
//   walls and copper edges at the back.
// Guessed: where exactly the windows at the back are, both narrow ends of the front block, and what stands on the roofs.
// Plan: u = out of the front on the square (north-east), w = along it to the south-east; origin = the northern corner of that front. Heights v from the
//   pavement.
import { M, hex, mul, area } from '../../../../tools/geom.mjs';
import { Plan, hole, loft, pane, path } from '../old-gertrude/kit.mjs';
const { hypot, round, max, min, abs, sin, tan, atan2, cos, PI } = Math;
const DOLO = ['#c6ab95', '#bfa08b', '#ccb49d', '#b99f8c', '#c9ad98', '#c2a995', '#b89683'].map(c => hex(c).map((v, i) => v * .6 + hex('#c2a894')[i] * .4)),
    JOINT = hex('#8d7768'), GROOVE = hex('#4e3f38'), COPPER = hex('#3a302d'), CAP = hex('#5a3b33');
const FRAME = hex('#a7a9a8'), DARK = hex('#2b2c2e'), ROOF = hex('#6a6a67'), GRAN = hex('#8a8883'), GRAN2 = hex('#77756f'), SOFFIT = hex('#8f7c6d'), WHITE =
    hex('#dcdedd'), SOIL = hex('#4a4031'), THUJA = hex('#31452a');
const O = [-396.07, -496.74], DEG = -38.8933;
const rect = (l, r, b, t) => hole({ c: (l + r) / 2, w: r - l, sill: b, top: t, kind: 'rect' });
const wobble = n => {
  const x = sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** corners [u, w, radius], turned into a ring with round corners; keeps the number of the corner each side starts from */
function rounded(pts) {
  const out = [], n = pts.length;
  pts.forEach((p, i) => {
    const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]], rad = p[2] || 0;
    if (!rad) {
      out.push([p[0], p[1], i]);
      return;
    }
    const unit = q => {
      const l = hypot(q[0] - p[0], q[1] - p[1]);
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    }, x = unit(a), y = unit(b);
    const half = Math.acos(max(-1, min(1, x[0] * y[0] + x[1] * y[1]))) / 2, cut = rad / tan(half), m = unit([p[0] + x[0] + y[0], p[1] + x[1] + y[1]]), c =
        [p[0] + m[0] * rad / sin(half), p[1] + m[1] * rad / sin(half)];
    const t0 = atan2(p[1] + x[1] * cut - c[1], p[0] + x[0] * cut - c[0]), t1 = atan2(p[1] + y[1] * cut - c[1], p[0] + y[0] * cut - c[0]);
    let d = t1 - t0;
    if (d > PI) d -= 2 * PI;
    if (d < -PI) d += 2 * PI;
    const k = max(3, round(abs(d) * rad / .45));
    for (let j = 0; j <= k; j++) out.push([c[0] + rad * cos(t0 + d * j / k), c[1] + rad * sin(t0 + d * j / k), j === k ? i : -1]);
  });
  return out;
}

function build(mesh, { ground, lo = -1, base = 5.3 }) {
  // paving at h metres above the sea, a kerb higher than the scan
  const P = new Plan(mesh, O, DEG), lights = [], walls = [], low = min(lo, 0) - .1, sea = h => h - base + ground;

  // ---------- parts of a wall ----------
  /** upright slabs of dolomite, each a little different, with dark joints */
  const slabs = (F, a, b, v0, v1, d = 0) => {
    if (b - a < .02 || v1 - v0 < .02) return;
    const n = max(1, round((b - a) / .42)), w = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const l = a + i * w, s = wobble(l * 3.1 + F.a[0] + F.a[1] * 1.7), h = v1 - v0, cuts = h > 4 ? [0, .22 + s * .2, .6 + s * .18, 1] : [0, 1];
      for (let k = 0; k + 1 < cuts.length; k++) F.wall(l, v0 + h * cuts[k], l + w, v0 + h * cuts[k + 1],
          DOLO[Math.floor(wobble(s * 91 + k * 7.7) * DOLO.length)], M.PLASTER, undefined, d);
      if (i) F.wall(l - .009, v0, l + .009, v1, JOINT, M.METAL, undefined, d + .008);
    }
  };
  /** slabs with rectangular openings [left, right, bottom, top] side by side */
  const pierced = (F, a, b, v0, v1, holes, d = 0) => {
    let l = a;
    for (const [x, y, s, t] of [...holes].sort((p, q) => p[0] - q[0])) {
      slabs(F, l, x, v0, v1, d);
      slabs(F, x, y, v0, s, d);
      slabs(F, x, y, t, v1, d);
      l = y;
    }
    slabs(F, l, b, v0, v1, d);
  };
  const reveal = (F, [l, r, b, t], d0, d1, col = SOFFIT) => {
    const p = path(rect(l, r, b, t));
    loft(F, p, d0, p, d1, col, M.PLASTER);
  };
  /** a pane with a pale metal frame */
  const light = (F, l, r, b, t, d, kind = 0) => {
    pane(F, rect(l, r, b, t), d, kind, .12);
    for (const [x, y, s, z] of [[l, l + .045, b, t], [r - .045, r, b, t], [l, r, b, b + .05], [l, r, t - .05, t]]) F.wall(x, s, y, z, FRAME, M.METAL,
        undefined, d + .03);
  };
  /** one bay between two grooves: a slab panel that stands out, with a strip of windows and copper sheet in it */
  const OUT = .11, bay = (F, a, p, foot, top, tiers) => {
    const l = a + .045, r = a + p - .045, c = a + p / 2, w = p * .27;
    F.wall(a, foot, l, top, GROOVE, M.METAL);
    F.wall(r, foot, a + p, top, GROOVE, M.METAL);
    F.quad([l, foot, 0], [l, foot, OUT], [l, top, OUT], [l, top, 0], null, SOFFIT, M.PLASTER);
    F.quad([r, foot, OUT], [r, foot, 0], [r, top, 0], [r, top, OUT], null, SOFFIT, M.PLASTER);
    F.quad([l, foot, 0], [r, foot, 0], [r, foot, OUT], [l, foot, OUT], null, SOFFIT, M.PLASTER);
    if (!tiers) {
      slabs(F, l, r, foot, top, OUT);
      return;
    }
    const h = [c - w, c + w, tiers[0][0], tiers.at(-1)[1]];
    pierced(F, l, r, foot, top, [h], OUT);
    reveal(F, h, OUT, -.2);
    tiers.forEach(([b, t], i) => {
      light(F, h[0], h[1], b, t, -.2);
      const next = tiers[i + 1];
      if (next) {
        F.wall(h[0], t, h[1], next[0], COPPER, M.METAL, undefined, -.17);
        for (const k of [-.12, .12]) F.box(c + k - .012, t, c + k + .012, next[0], -.17, -.14, mul(COPPER, 1.4), M.METAL, undefined, 'lr');
      }
    });
  };
  /** a single window in a raised frame of slabs, as at the ends of the front */
  const framed = (F, c, b, t) => {
    const w = .4, W = .74, H = .5, d = .2, hol = [c - w, c + w, b, t];
    pierced(F, c - W, c + W, b - H, t + H, [hol], d);
    reveal(F, hol, d, .04);
    light(F, ...hol, .04); // in front of the slabs behind the frame

    const o = [c - W, c + W, b - H, t + H];
    F.quad([o[0], o[2], 0], [o[0], o[2], d], [o[0], o[3], d], [o[0], o[3], 0], null, SOFFIT, M.PLASTER);
    F.quad([o[1], o[2], d], [o[1], o[2], 0], [o[1], o[3], 0], [o[1], o[3], d], null, SOFFIT, M.PLASTER);
    F.quad([o[0], o[2], 0], [o[1], o[2], 0], [o[1], o[2], d], [o[0], o[2], d], null, SOFFIT, M.PLASTER);
    F.box(o[0] - .02, o[3], o[1] + .02, o[3] + .05, 0, d + .05, COPPER, M.METAL, undefined, 'lrtb');
  };
  /** a wide window with bars */
  const glazed = (F, l, r, b, t, n, rows, d, kind = 2) => {
    pane(F, rect(l, r, b, t), d, kind, .1);
    for (let i = 0; i <= n; i++) {
      const u = l + (r - l) * i / n;
      F.box(max(l, u - .04), b, min(r, u + .04), t, d, d + .1, DARK, M.METAL, undefined, 'lr');
    }
    for (const v of [b + .04, ...rows, t - .04]) F.box(l, v - .04, r, v + .04, d, d + .09, DARK, M.METAL, undefined, 'tb');
  };
  /** thin copper edge of a roof, and the back of the parapet */
  const edge = (F, v) => {
    F.box(-.02, v - .09, F.L + .02, v + .07, -.32, .15, CAP, M.METAL, undefined, 'tb');
    F.quad([F.L, v - .45, -.32], [0, v - .45, -.32], [0, v + .07, -.32], [F.L, v + .07, -.32], null, GRAN, M.PLASTER);
  };

  /** a block with round corners. draw(F, i) returns true when it has drawn side i itself; from(i) = height where side i starts */
  const block = (pts, top, from = () => low, draw = () => false, line) => {
    const pos = area(pts) > 0, ring = rounded(pts), flat = ring.map(p => [p[0], p[1]]), n = ring.length;
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % n], F = pos ? P.face([q[0], q[1]], [p[0], p[1]]) : P.face([p[0], p[1]], [q[0], q[1]]);
      if (F.L < .02) return;
      const i = p[2], v0 = i < 0 ? from(pts.findIndex(z => hypot(z[0] - p[0], z[1] - p[1]) < (z[2] || 0) * 1.6 + .1)) : from(i);
      if (v0 === null) return;
      if (!(i >= 0 && draw(F, i, v0))) slabs(F, 0, F.L, v0, top);
      if (line) F.box(-.03, line, F.L + .03, line + .14, 0, .09, COPPER, M.METAL, undefined, 'tb');
      edge(F, top);
    });
    P.flat(flat, top - .35, ROOF, M.ROOF_FLAT);
    return flat;
  };

  // ---------- front block on the square ----------
  const p = 1.38, TIERS = [[4.2, 6.15], [7.75, 9.7], [11.3, 13.2]], FOOT = 1.4, LINTEL = 4.95, FLOOR = sea(6.4), H1 = 14.9, first = 1.7 + p + .06;
  const N = 34, isMid = i => i >= 17 && i < 29, isDoor = i => i >= 19 && i < 27, dl = first + 19 * p, dr = first + 27 * p, DEEP = 1.7, wOf = s => 55.8 - s;
  const FRONT = [[0, -1.8, 3], [0, 58.8, 3], [-10.6, 58.8, 1.2], [-10.6, -1.8, 1.2]];
  const front = block(FRONT, H1, i => i === 2 ? 11 : low, (F, i) => {
    if (i === 0) {
      const end = first + N * p, a = first + 17 * p, b = first + 29 * p;
      slabs(F, 0, a, low, FOOT);
      slabs(F, b, F.L, low, FOOT);
      slabs(F, a, dl, low, LINTEL);
      slabs(F, dr, b, low, LINTEL); // the plain wall under the panels
      slabs(F, 0, first - p, FOOT, H1);
      slabs(F, end + 2 * p, F.L, FOOT, H1);
      for (const x of [first - p, end, end + p]) bay(F, x, p, FOOT, H1);
      for (let k = 0; k < N; k++) bay(F, first + k * p, p, isMid(k) ? LINTEL : FOOT, H1, isMid(k) ? TIERS.slice(1) : TIERS);
      for (const [b0, t0] of TIERS) {
        framed(F, .85, b0, t0);
        framed(F, F.L - .85, b0, t0);
      }
      // entrance: glass set back between two walls, on the level of the upper steps
      F.quad([dl, low, 0], [dl, low, -DEEP], [dl, LINTEL, -DEEP], [dl, LINTEL, 0], null, DOLO[1], M.PLASTER);
      F.quad([dr, low, -DEEP], [dr, low, 0], [dr, LINTEL, 0], [dr, LINTEL, -DEEP], null, DOLO[0], M.PLASTER);
      F.quad([dl, LINTEL, -DEEP], [dr, LINTEL, -DEEP], [dr, LINTEL, OUT], [dl, LINTEL, OUT], null, SOFFIT, M.PLASTER);
      F.quad([dl, FLOOR, 0], [dr, FLOOR, 0], [dr, FLOOR, -DEEP], [dl, FLOOR, -DEEP], null, GRAN, M.GRANITE);
      glazed(F, dl, dr, FLOOR, LINTEL, 6, [FLOOR + 2.35], -DEEP);
      for (let k = 0; k < 6; k++) {
        const c = dl + (k + .5) * (dr - dl) / 6;
        F.box(c - .03, FLOOR, c + .03, FLOOR + 2.35, -DEEP, -DEEP + .09, DARK, M.METAL, undefined, 'lr');
        if (k % 5) for (const s of [-1, 1]) F.box(c + s * .13 - .02, FLOOR + .85, c + s * .13 + .02, FLOOR + 1.35, -DEEP + .1, -DEEP + .16, WHITE, M.METAL);
      }
      F.box(dl - 2.15, FLOOR + 1.35, dl - 1.5, FLOOR + 2.1, 0, .04, hex('#c9c7c0'), M.METAL); // plate beside the door
      for (const k of [.2, .5, .8]) lights.push([...F.P(dl + (dr - dl) * k, LINTEL - .25, -DEEP / 2), .8]);
      return true;
    }
    if (i === 1 || i === 3) {
      const q = 1.45, n = 3, a = (F.L - n * q) / 2;
      slabs(F, 0, F.L, low, FOOT);
      slabs(F, 0, a, FOOT, H1);
      slabs(F, a + n * q, F.L, FOOT, H1);
      for (let k = 0; k < n; k++) bay(F, a + k * q, q, FOOT, H1, TIERS);
      return true;
    }
    return false;
  });

  // steps: two flights with a landing between them, laid on the slope the scan measured
  const flight = (n, u0, u1, y0, y1, w0, w1) => {
    for (let i = 0; i < n; i++) P.block(-.05, u0 + (u1 - u0) * (n - i) / n, w0, w1, y0 + (y1 - y0) * i / n - (i ? 0 : .5), y0 + (y1 - y0) * (i + 1) / n,
        i % 2 ? GRAN : mul(GRAN, 1.05), M.GRANITE);
  };
  const LAND = sea(5.76), PLAZA = sea(5.02);
  flight(5, 9.4, 12.6, PLAZA, LAND, 15.6, 26);
  flight(5, 2.9, 5.7, LAND, FLOOR, wOf(dr) - 2.6, wOf(dl) + 1.6);
  // blocks at both ends of the lower flight
  for (const [a, b, c, e] of [[14.8, 15.6, 10.6, 12.7], [26, 27, 8.4, 12.7]]) P.block(c, e, a, b, PLAZA - .5, sea(5.98), GRAN2, M.GRANITE,
      { top: [GRAN, M.GRANITE] });

  // flower bed with its low wall, columnar thujas and flagpoles
  {
    const bed = [[6.9, 27], [6.9, 55.2], [12.9, 54.9], [15.3, 52.7], [15.2, 28.6], [13.2, 27]], y = sea(5.82);
    P.prism(bed, PLAZA - .5, y - .14, GRAN2, M.GRANITE, { top: false });
    P.round(bed, F => {
      F.box(-.05, y - .14, F.L + .05, y, -.35, .08, GRAN, M.GRANITE, undefined, 'lrtb');
      for (let u = .4; u < F.L; u += .4) F.wall(u - .015, PLAZA - .5, u + .015, y - .14, mul(GRAN2, .55), M.METAL, undefined, .008);
    });
    P.flat(bed, y - .06, SOIL, M.PLASTER);
    const at = bed.map(q => P.at(...q));
    at.forEach((q, i) => walls.push([q, at[(i + 1) % at.length], 0]));
    for (const [w, h] of [[43.5, 4.4], [47.4, 5.1], [51.5, 4.7]]) P.lathe(8.3, w, y - .1, [[.3, 0], [.5, h * .2], [.47, h * .6], [.2, h * .92], [0, h]], 8,
        THUJA, M.HEDGE);
    for (let i = 0; i < 5; i++) {
      const w = 32.5 + i * 4.4;
      P.tube([13.6, w, y - .1], [13.6, w, y + 9.4], .06, .035, 8, WHITE);
      P.lathe(13.6, w, y + 9.4, [[.05, 0], [.06, .06], [0, .3]], 6, WHITE, M.METAL);
    }
  }

  // raised bed under the windows on the other side of the steps, behind the bicycle stands
  {
    const y = sea(5.9), side = P.rect(.2, 5.9, .8, 11.2), at = side.map(z => P.at(...z));
    P.prism(side, PLAZA - .5, y, GRAN2, M.GRANITE, { top: false });
    P.round(side, F => F.box(-.05, y - .14, F.L + .05, y, -.35, .08, GRAN, M.GRANITE, undefined, 'lrtb'));
    P.flat(side, y - .05, SOIL, M.PLASTER);
    at.forEach((z, i) => walls.push([z, at[(i + 1) % at.length], 0]));
  }

  // ---------- foyer block towards the fountain ----------
  const q = 1.4, T2 = [[4.8, 6.9], [8.2, 10.3], [11.6, 13]], H2 = 18.5, LINE = 15, el = 40.4 - 27.8, FOOT2 = 2.8;
  const FOYER = [[-16, 53.9], [-16, 79.6, 3], [-40.4, 79.6, 1.5], [-40.5, 67.5, .8], [-42.6, 64.1, 1], [-42.9, 60.9], [-51.6, 37.7, 2], [-51, 33.1, 1.5],
      [-42, 31], [-16, 31]];
  block(FOYER, H2, i => [0, 9].includes(i) ? 13 : i === 8 || i === 7 ? 10 : low, (F, i) => {
    if (i !== 1) return false;
    const a = .75, b = a + 12 * q, x0 = el - 1.5, x1 = x0 + 4.7; // F runs from u = -38.9 to -19
    slabs(F, 0, x0, low, FOOT2);
    slabs(F, x1, F.L, low, FOOT2);
    slabs(F, 0, a, FOOT2, H2);
    slabs(F, b, F.L, FOOT2, H2);
    for (let k = 0; k < 12; k++) bay(F, a + k * q, q, FOOT2, H2, T2);
    F.box(a, LINE - .02, b, LINE + .16, OUT, OUT + .08, COPPER, M.METAL, undefined, 'lrtb');
    F.quad([x0, low, 0], [x0, low, -1.9], [x0, FOOT2, -1.9], [x0, FOOT2, 0], null, DOLO[1], M.PLASTER);
    F.quad([x1, low, -1.9], [x1, low, 0], [x1, FOOT2, 0], [x1, FOOT2, -1.9], null, DOLO[0], M.PLASTER);
    F.quad([x0, FOOT2, -1.9], [x1, FOOT2, -1.9], [x1, FOOT2, OUT], [x0, FOOT2, OUT], null, SOFFIT, M.PLASTER);
    F.quad([x0, .3, 0], [x1, .3, 0], [x1, .3, -1.9], [x0, .3, -1.9], null, GRAN, M.GRANITE);
    F.box(x0 - .3, low, x1 + .3, .3, 0, .35, GRAN, M.GRANITE);
    F.box(x0 - .3, low, x1 + .3, .15, .35, .7, GRAN2, M.GRANITE);
    glazed(F, x0, x1, .3, FOOT2, 4, [], -1.9);
    lights.push([...F.P((x0 + x1) / 2, FOOT2 - .2, -.9), .6]);
    return true;
  });
  // copper line round the back of this block; its rounded eastern corner and the side of the square have none
  P.round(rounded(FOYER).map(z => [z[0], z[1]]), F => {
    const c = F.P(F.L / 2, 0, 0), u = (c[0] - O[0]) * P.E[0] + (c[2] - O[1]) * P.E[1];
    if (u < -38.8) F.box(-.02, LINE, F.L + .02, LINE + .12, 0, .07, COPPER, M.METAL, undefined, 'tb');
  });
  // the lower slab in front of its north-eastern side, with a strip of glass at the end
  block([[-13.8, 55.6], [-13.8, 76], [-16.05, 76], [-16.05, 55.6]], 14, i => i === 2 ? null : low, (F, i) => {
    if (i !== 1) return false;
    F.wall(0, low, F.L, .4, DOLO[3], M.PLASTER);
    F.wall(0, 13.2, F.L, 14, COPPER, M.METAL);
    glazed(F, 0, F.L, .4, 13.2, 2, [2.6, 4.8, 7, 9.2, 11.4], -.02, 0);
    return true;
  });

  // ---------- behind the front ----------
  block([[-10.6, .8], [-14.1, 1], [-14.1, -6.3, 1.2], [-16, -8.1, 1.2], [-20.8, -8.1], [-20.9, -9.6], [-28.4, -9.6, 1.5], [-29.2, -7.1], [-29.2, 23],
      [-47.5, 29.3, 1], [-46.5, 32.2], [-15.9, 30.9], [-15.9, 55.6], [-10.6, 55.6]], H1, i => i === 11 ? null : low, (F, i, v0) => {
    if (i !== 7 || F.L < 20) return false;
    const g = [3, F.L - 3, 1.1, 3.3], k = [3, F.L - 3, 6.2, 8.2];
    for (const [v, t, h] of [[v0, 5, g], [5, H1, k]]) {
      pierced(F, 0, F.L, v, t, [h]);
      reveal(F, h, 0, -.2);
      glazed(F, ...h, 14, [], -.2, 0);
    }
    return true;
  });
  block([[-15.7, -4.5, 1.5], [-15.7, 13.7, 1.5], [-29.1, 13.7], [-29.1, -4.5]], 17.3, () => H1 - .4);

  // ---------- low halls towards the canal ----------
  const H3 = 11.1, band = (F, v0, top, hs, rows = [[], []]) => {
    const cut = hs.length > 1 ? (hs[0][3] + hs[1][2]) / 2 : top;
    hs.forEach((h, j) => {
      pierced(F, 0, F.L, j ? cut : v0, j === hs.length - 1 ? top : cut, [h]);
      reveal(F, h, 0, -.35);
      glazed(F, ...h, max(2, round((h[1] - h[0]) / 1.15)), rows[j], -.35, 2);
    });
    return true;
  };
  block([[-52.4, 31], [-53.8, 27.9, .6], [-71.9, 33.8, 1.2], [-70.9, 36.8], [-82.3, 40.6, 1.2], [-80.9, 44.4], [-86.7, 46.3, 1.2], [-80.6, 62], [-80.6, 67.1],
      [-52.5, 67], [-52.1, 63], [-42.9, 60.9], [-46, 38], [-46, 31]], H3, i => [8, 9, 10, 11, 12].includes(i) ? null : low, (F, i, v0) =>
    i === 6 ? band(F, v0, H3, [[1, F.L - .8, .9, 2.8], [1, F.L - .8, 4.4, 8.6]], [[], [5.8, 7.2]]) : i === 1 ?
        band(F, v0, H3, [[1.2, F.L - 1.2, 1, 3], [1.2, F.L - 1.2, 5, 7.4]]) : i === 3 ? band(F, v0, H3, [[1, F.L - 1, 4.4, 7.4]]) : false);
  block([[-80.6, 62], [-80.5, 80.8, 1.5], [-53.5, 80.5, 1.5], [-52.3, 62]], 14.5, i => i === 3 ? 10.5 : low, (F, i, v0) => {
    if (i !== 1) return false;
    const n = 12, a = (F.L - n * q) / 2;
    slabs(F, 0, F.L, v0, 1.4);
    slabs(F, 0, a, 1.4, 14.5);
    slabs(F, a + n * q, F.L, 1.4, 14.5);
    for (let k = 0; k < n; k++) bay(F, a + k * q, q, 1.4, 14.5, [[3.6, 5.5], [6.8, 8.7], [10, 11.9]]);
    return true;
  });
  // wall between this hall and the foyer block
  {
    const G = P.face([-53, 66.9], [-40.6, 66.9]);
    slabs(G, 0, G.L, low, H3);
    edge(G, H3);
    P.flat([[-53, 66.9], [-40.6, 66.9], [-42.8, 60.9], [-52.1, 63]], H3 - .35, ROOF, M.ROOF_FLAT);
  }

  // ---------- on the roofs ----------
  for (const [u, w, a, b, y, h] of [[-5.5, 8, 1.6, 1.1, H1, 1], [-5.5, 44, 1.6, 1.1, H1, 1], [-24, 45, 3, 5, H2, 1.3], [-30, 66, 2, 2, H2, 1.1],
      [-22, 4, 2, 3, 17.3, 1.2], [-66, 50, 3, 4, H3, 1.2], [-68, 72, 2.4, 2, 14.5, 1.1]]) P.block(u - a, u + a, w - b, w + b, y - .35, y - .35 + h, FRAME,
      M.METAL);
  for (const [u, w] of [[-20, 74], [-37, 70]]) {
    P.tube([u, w, H2 - .35], [u, w, H2 + 3.4], .05, .04, 6, FRAME);
    P.block(u - .12, u + .12, w - .12, w + .12, H2 + 1.8, H2 + 3.2, WHITE, M.METAL, { bottom: true });
  }

  const g = ground, S = (r, y0, y1) => ({ r: r.map(z => P.at(z[0], z[1])), y0: y0 && g + y0, y1: g + y1, top: g + y1, wall: mul(DOLO[1], .8), roof: ROOF });
  const shells = [S(front, 0, H1), S(FOYER, 0, H2), S(P.rect(-29.2, -10.6, -8, 31), 0, H1), S(P.rect(-15.9, -10.6, 31, 55.6), 0, H1),
      S(P.rect(-29.1, -15.7, -4.5, 13.7), H1, 17.3), S([[-52.4, 31], [-71.9, 33.8], [-82.3, 40.6], [-86.7, 46.3], [-80.6, 62], [-42.9, 61.5]], 0, H3),
      S(P.rect(-80.6, -53, 62, 80.6), 0, 14.5)];
  return { lights, walls, shells };
}

export default { id: 87494012, replaces: 'building', ownFoot: true, build: ({ mesh, ...o }) => build(mesh, o) };
