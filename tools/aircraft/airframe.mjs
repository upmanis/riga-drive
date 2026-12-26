// An aircraft from its numbers: fuselage, wings, tail, engines, landing gear, windows and lettering. The numbers of each type are in types.mjs.
// In the lists of a type, s is the distance behind the tip of the nose and heights are above the lowest line of the fuselage (`belly` is how high that is).
// q is the level of detail: 0 the finest, 1 from 60 m on, 2 from 200 m on.
import {
  BARE, BLACK, BURNT, DARK, GLASS, LENS, Mesh, STEEL, TAU, add, both, box, cross, curve, face, flat, join, letters, lid, line, metal, mirrored, mix,
    mixv, mul, norm, pipe,
  rod, rounded, sat, skin, sub, tube, turned, wheel, wing,
} from './kit.mjs';

const GAP = flat('#6d7275'),
  RIM = metal('#a9adb0'),
  GEAR = metal('#d4d7d6'),
  OLEO = BARE,
  /** a cabin window with its blind down */ BLIND = flat('#aeb1ae', 0.7);

/** The fuselage as a surface: at(s, a, h) with a the angle from the top, to the left side; a below 0 is the right side. */
export function hull({ L, body = L, belly, top, low, half }) {
  const r = Math.sqrt,
    [T, B, W] = [top, low, half].map(t => {
      const f = curve(t.map(([s, v]) => [r(s), v]));
      return s => f(r(Math.max(0, s)));
    });
  const Z = s => L / 2 - s;
  const spot = (s, a) => {
    const t = T(s),
      b = B(s),
      y = (t + b) / 2;
    return [W(s) * Math.sin(a), belly + y + ((t - b) / 2) * Math.cos(a), Z(s)];
  };
  const normal = (s, a) => {
    const e = 0.004,
      q = Math.max(0.003, Math.min(body - 0.003, s)),
      u = sub(spot(q + e, a), spot(q - Math.min(e, q * 0.9), a)),
      v = sub(spot(q, a + 0.01), spot(q, a - 0.01));
    return norm(cross(v, u));
  };
  const at = (s, a, h = 0) => (h ? add(spot(s, a), mul(normal(s, a), h)) : spot(s, a));
  /** the angle at a height above the belly, on the left side */
  const angle = (s, y) => {
    const t = T(s),
      b = B(s);
    return Math.acos(Math.max(-1, Math.min(1, (2 * y - t - b) / (t - b))));
  };
  /** on the surface: u metres to the right as the reader sees it, v metres up; side 1 left, -1 right */
  const page = (s, y, side) => {
    const R = (T(s) - B(s)) / 2,
      a = angle(s, y);
    return (u, v, h = 0) => at(s + u * side, side * (a - v / R), h);
  };
  return { L: body, belly, T, B, W, Z, at, normal, angle, page };
}

/** A sheet on the fuselage between an upper and a lower line of [s, height] with as many points each, left side. */
function sheet(m, F, up, low, h, mat, n = 2, step = 0) {
  const fine = l => {
    const p = l.map(([s, y, ang]) => [s, ang ?? F.angle(s, y)]);
    return n < 2 ? p : p.slice(1).flatMap((c, i) => [0, 1, 2].map(k => mixv(p[i], c, k / 3))).concat([p.at(-1)]);
  };
  if (step) { // a long stripe: corners every few metres, so that it follows the fuselage
    const [a, b] = [up, low].map(l => [curve(l.map(p => [p[0], p[1]])), l[0][0], l.at(-1)[0]]),
      k = Math.ceil((a[2] - a[1]) / step);
    [up, low] = [a, b].map(([f, s0, s1]) => Array.from({ length: k + 1 }, (_, i, s = mix(s0, s1, (i / k) ** 1.4)) => [s, f(s)]));
  }
  const plain = l => l.map(([s, y]) => [s, F.angle(s, y)]),
    U = step ? plain(up) : fine(up),
    D = step ? plain(low) : fine(low);
  skin(m, U.map((p, i) => Array.from({ length: n + 1 }, (_, k) => F.at(mix(D[i][0], p[0], k / n), mix(D[i][1], p[1], k / n), h))), mat);
}

function fuselage(m, F, S, q) {
  const N = [72, 32, 14][q],
    M = [70, 30, 13][q],
    { L } = F,
    A = Array.from({ length: N }, (_, j) => (j / N) * TAU);
  // stations: close together at the nose, wider along the cabin
  const nose = S.noseEnd ?? 7,
    tail = S.tailStart ?? L * 0.66,
    n0 = Math.round(M * 0.42),
    n1 = q === 2 ? 1 : Math.round(M * 0.16),
    n2 = M - n0 - n1;
  const st = [];
  for (let i = 0; i <= n0; i++) st.push(nose * (i / n0) ** 1.9);
  for (let i = 1; i <= n1; i++) st.push(mix(nose, tail, i / n1));
  for (let i = 1; i <= n2; i++) st.push(mix(tail, L, i / n2));
  const run = (from, to, list, mat) => {
    // from, to: borders of this colour as a function of the angle
    const P = list.map(t => A.map(a => mix(from(a), to(a), t)));
    skin(m, P.map(r => r.map((s, j) => F.at(s, A[j]))), mat, { wrap: true, flip: true, normal: (i, j) => F.normal(P[i][j], A[j]) });
  };
  const parts = S.bands ?? [];
  let from = () => 0;
  const edges = [...parts.map(b => [b.from, b.mat]), [null, null]];
  let mat = S.paint,
    start = 0;
  for (const [g, next] of edges) {
    const to = g ?? (() => L),
      mid = g ? g(Math.PI / 2) : L,
      inside = st.filter(s => s > start + 0.02 && s < mid - 0.02).map(s => (s - start) / (mid - start));
    run(from, to, [0, ...inside, 1], mat);
    from = to;
    start = mid;
    mat = next;
  }
  const end = A.map(a => F.at(L, a)); // the hole of the auxiliary engine
  if (F.W(L) > 0.03) lid(m, end, S.apu ? BURNT : mat ?? S.paint, [0, 0, -1]);
  if (S.apu && q === 0) turned(m, [0, F.belly + (F.T(L) + F.B(L)) / 2, F.Z(L) - 0.02], [0, 0, -1],
    [[0, F.W(L) * 0.98], [0.05, F.W(L) * 0.85], [0.02, F.W(L) * 0.7]], 20, () => STEEL);
  // sheets of another colour along the whole side
  for (const { up, low, mat: c, thin } of S.stripes ?? [])
    both(m, h => sheet(h, F, up, low, [0.012, 0.03, 0.08][q], c, thin ? 1 : [10, 5, 3][q], [0.7, 1.6, 4][q]));
}

function windows(m, F, S, q) {
  const { windows: W } = S,
    h = [0.014, 0.035, 0.09][q];
  if (W) {
    const list = [];
    for (const [a, b] of W.rows) {
      const n = Math.round((b - a) / W.pitch);
      for (let i = 0; i <= n; i++) list.push(mix(a, b, n ? i / n : 0));
    }
    for (const side of [1, -1]) {
      if (q === 2) { // from far away the row is one dark line
        for (const [a, b] of W.rows) {
          const p = F.page(a, W.y, side),
            n = 6;
          skin(m, Array.from({ length: n + 1 }, (_, i) => [-1, 1].map(k => p(((b - a) * (side > 0 ? i : i - n)) / n * 1, k * W.h * 0.3, h))),
            flat('#7c8287'), {});
        }
        continue;
      }
      list.forEach((s, i) => {
        const p = F.page(s, W.y, side),
          out = rounded(W.w, W.h, Math.min(W.w, W.h) * (W.round ?? 0.45), q ? 2 : 4),
          blind = !q && (Math.imul(i + 7, 2654435761 ^ (side * 77)) >>> 0) % 100 < 18;
        const N = F.normal(s, side * F.angle(s, W.y));
        if (!q) {
          const big = rounded(W.w + 0.07, W.h + 0.07, Math.min(W.w, W.h) * (W.round ?? 0.45) + 0.03, 4);
          skin(m, [...big, big[0]].map((c, k) => [p(...c, 0.011), p(...[...out, out[0]][k], 0.017)]), RIM);
        }
        lid(m, out.map(c => p(...c, h)), blind ? BLIND : GLASS, N);
        if (blind) return;
        if (!q) face(m, [p(-W.w * 0.36, W.h * 0.2, h + 0.003), p(W.w * 0.36, W.h * 0.2, h + 0.003), p(W.w * 0.26, W.h * 0.4, h + 0.003),
          p(-W.w * 0.26, W.h * 0.4, h + 0.003)], BLIND, N);
      });
    }
  }
  // cockpit: every pane has an upper and a lower line; the frame is a wider sheet under it
  both(m, half => {
    for (const { up, low } of S.cockpit) {
      if (q < 2) {
        const c = [...up, ...low].reduce((a, p) => [a[0] + p[0] / (2 * up.length), a[1] + (p[2] ?? F.angle(p[0], p[1])) / (2 * up.length)], [0, 0]);
        const wide = l => l.map(p => {
          const a = p[2] ?? F.angle(p[0], p[1]),
            d = [(p[0] - c[0]), (a - c[1]) * F.W(c[0])],
            k = 1 + 0.045 / Math.max(0.2, Math.hypot(...d));
          return [c[0] + d[0] * k, 0, Math.max(0.004, c[1] + (d[1] * k) / F.W(c[0]))];
        });
        sheet(half, F, wide(up), wide(low), h * 0.7, S.frame ?? metal('#8d9194'), [6, 3][q]);
      }
      sheet(half, F, up, low, h * 1.35, GLASS, [6, 3, 1][q]);
    }
  });
}

function doors(m, F, S, q) {
  if (q === 2) return;
  const w = [0.018, 0.035][q],
    h = [0.007, 0.02][q];
  for (const d of S.doors ?? [])
    for (const side of d.side ? [d.side] : [1, -1]) {
      const p = F.page(d.s, d.y, side),
        out = rounded(d.w, d.h, d.r ?? 0.12, q ? 1 : 4);
      line(m, p, h, [...out, out[0]], w, d.mat ?? GAP, [0.12, 0.4][q]);
      if (q) continue;
      if (d.sill) line(m, p, h + 0.002, [[-d.w / 2 - 0.02, -d.h / 2 - 0.06], [d.w / 2 + 0.02, -d.h / 2 - 0.06]], 0.09, RIM, 0.12);
      if (d.pane) lid(m, rounded(0.16, 0.24, 0.07, 3).map(([a, b]) => p(a, b + d.h * 0.22, h + 0.004)), GLASS, F.normal(d.s, side * F.angle(d.s, d.y)));
      if (d.handle !== false) {
        const u = side * d.w * 0.3;
        lid(m, rounded(0.1, 0.2, 0.04, 3).map(([a, b]) => p(a + u, b - 0.05, h + 0.003)), RIM, F.normal(d.s, side * F.angle(d.s, d.y)));
      }
    }
}

/** Bulge under the fuselage that carries the wing. */
function fairing(m, F, { s0, s1, w, lo, hi, mat, power = 2.5 }, S, q) {
  const N = [30, 16, 8][q],
    M = [26, 12, 5][q],
    c = mat ?? S.paint;
  const rows = Array.from({ length: M + 1 }, (_, i) => {
    const t = i / M,
      f = Math.max(0.0001, Math.sin(Math.PI * t ** 0.92)) ** 0.42,
      s = mix(s0, s1, t),
      half = F.W(s) * 0.35 + (w - F.W(s) * 0.35) * f ** 0.8,
      y0 = F.belly + mix(F.B(s) + 0.2, lo, f),
      y1 = F.belly + mix(F.B(s) + 0.5, hi, f);
    return Array.from({ length: N + 1 }, (_, j) => {
      const a = Math.PI * (0.5 + j / N),
        x = Math.sin(a),
        y = Math.cos(a);
      return [Math.sign(x) * Math.abs(x) ** (2 / power) * half, y1 + (y1 - y0) * -(Math.abs(y) ** (2 / power)), F.Z(s)];
    });
  });
  skin(m, rows, c, { flip: true });
}

/** A long rounded body along the aircraft, such as the housing of a wheel or the hump over a high wing. */
function pod(m, F, { x = 0, y, s0, s1, w, h, mat, blunt = 0.5, power = 2.3, drop = 0 }, S, q) {
  const n = [28, 14, 8][q],
    k = [22, 10, 5][q];
  skin(m, Array.from({ length: k + 1 }, (_, i) => {
    const t = i / k,
      f = Math.sin(Math.PI * mix(0.0001, 0.9999, t) ** 0.9) ** blunt;
    return Array.from({ length: n }, (_, j) => {
      const a = (j / n) * TAU,
        u = Math.sin(a),
        v = Math.cos(a);
      return [x + (Math.sign(u) * Math.abs(u) ** (2 / power) * w * f) / 2,
        F.belly + y + (Math.sign(v) * Math.abs(v) ** (2 / power) * h * f) / 2 + drop * t, F.Z(mix(s0, s1, t))];
    });
  }), mat ?? S.paint, { wrap: true, flip: true });
}

/** A turbofan. x, y, s: middle of its inlet; R: half its greatest width; len: to the end of the fan duct. */
function engine(m, F, E, S, q) {
  const { x, y, s, R, len, fan = R * 0.8, blades = 20, mat = S.paint, squash = 1, core = len * 0.3 } = E,
    n = [48, 24, 12][q],
    c = [x, y, F.Z(s)],
    r = R * (E.lip ?? 0.86),
    lip = E.lipMat ?? BARE,
    way = [0, E.up ?? 0, 1];
  const prof = q === 2
    ? [[-len, R * 0.72], [-len * 0.6, R * 0.97], [-len * 0.3, R], [-0.05, r], [0, r * 0.95], [-len * 0.21 - 0.2, fan]]
    : [
      [-len * 0.82, R * 0.7], [-len, R * 0.735], [-len, R * 0.76], [-len * 0.86, R * 0.85], [-len * 0.68, R * 0.945], [-len * 0.5, R * 0.99],
        [-len * 0.35, R], [-len * 0.2, R * 0.975],
      [-len * 0.1, R * 0.93], [-0.12, r * 1.028], [-0.045, r * 0.995], [-0.01, r * 0.97], [0, r * 0.945], [-0.012, r * 0.92], [-0.06, r * 0.9],
        [-0.16, r * 0.885], [-len * 0.13, fan * 1.005], [-len * 0.21, fan], [-len * 0.21 - 0.2, fan],
    ];
  const k = prof.length;
  /** half its width, d metres behind the inlet */
  const outer = d => {
    let i = 3;
    while (i < k - 1 && prof[i][0] < -d) i++;
    return mix(prof[i - 1][1], prof[i][1], (-d - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0]));
  };
  turned(m, c, way, prof, n, i => (q === 2 ? (i < 3 ? mat : i === 3 ? lip : BURNT) : i < 1 ? BURNT : i < 9 ? mat : i < k - 4 ? lip : metal('#8f9396')),
    { squash });
  // fan
  const f = [x, y, F.Z(s) - len * 0.21],
    hub = fan * 0.3;
  turned(m, add(f, [0, 0, -0.06]), [0, 0, 1], [[-0.12, fan * 1.0], [-0.12, 0]], n, () => (q === 0 ? DARK : flat('#24272a')));
  if (q < 2) {
    const B = q ? 12 : blades;
    for (let b = 0; b < B; b++) {
      const rows = Array.from({ length: q ? 3 : 6 }, (_, i, z = i / (q ? 2 : 5)) => {
        const rad = mix(hub * 0.9, fan * 0.985, z),
          a0 = (b / B) * TAU + 0.16 * z * z,
          twist = mix(0.35, 1.02, z),
          chord = mix(0.17, 0.3, z) * fan * (20 / blades) ** 0.7;
        return Array.from({ length: q ? 2 : 4 }, (_, j, t = j / (q ? 1 : 3) - 0.5) => {
          const u = t * chord * Math.sin(twist) * 1.25,
            d = -t * chord * Math.cos(twist) + 0.03 * Math.cos(t * 3),
            a = a0 + u / rad;
          return add(f, [Math.sin(a) * rad, Math.cos(a) * rad, d + 0.04]);
        });
      });
      skin(m, rows, E.blade ?? metal('#4a5054'), { flip: true });
      skin(m, rows.map(l => l.map(p => add(p, [0, 0, -0.012]))), E.blade ?? metal('#4a5054'));
    }
  }
  turned(m, f, [0, 0, 1], [[-0.05, hub], [fan * 0.1, hub * 0.93], [fan * 0.26, hub * 0.68], [fan * 0.4, hub * 0.34], [fan * 0.46, 0]], q ? 10 : 28,
    () => E.spinner ?? flat('#2a2d30'));
  if (q === 0) {
    // the white mark on the spinner that shows when it turns
    const at = t => {
      const r0 = hub * mix(0.85, 0.12, t),
        z = fan * mix(0.155, 0.437, t),
        a = t * 4.2;
      return [r0, z, a];
    };
    skin(m, Array.from({ length: 15 }, (_, i) => [-1, 1].map(k => {
      const [r0, z, a] = at(i / 14),
        b = a + (k * 0.022) / Math.max(0.05, r0);
      return add(f, [Math.sin(b) * (r0 + 0.012), Math.cos(b) * (r0 + 0.012), z + 0.008]);
    })), flat('#e8e8e4'));
  }
  // hot nozzle and plug
  const e = [x, y, F.Z(s) - len];
  turned(m, e, [0, 0, 1], q === 2
    ? [[-core, R * 0.4], [len * 0.1, R * 0.6]]
    : [[-core + 0.25, R * 0.35], [-core, R * 0.375], [-core, R * 0.39], [-core * 0.5, R * 0.49], [0, R * 0.575], [len * 0.18, R * 0.62]], q ? n : 36,
      i => (i < 1 && q < 2 ? BURNT : STEEL), { squash });
  turned(m, e, [0, 0, 1], [[-core - R * 0.42, 0.01], [-core - R * 0.2, R * 0.13], [-core + 0.12, R * 0.26], [-core + 0.25, R * 0.28],
    [-core + 0.25, R * 0.35]], q ? 8 : 24, () => BURNT);
  if (q === 0) turned(m, e, [0, 0, 1], [[len * 0.05, R * 0.6], [len * 0.05, R * 0.74]], n, () => DARK, { squash }); // looking up the duct
  // seams of the cowls
  if (q === 0)
    for (const d of E.seams ?? [0.24, 0.62]) {
      const g = outer(len * d) + 0.006;
      turned(m, c, way, [[-len * d - 0.008, g], [-len * d + 0.008, g]], n, () => GAP, { squash });
    }
  if (E.title && q < 2)
    for (const side of [1, -1]) {
      const { text, tall, d, v = 0, mat: ink } = E.title;
      // it lies on the round of the engine at its widest
      letters(m, (u, w, h) => {
        const z = d + side * u,
          g = outer(z),
          a = (v + w) / R;
        return [x + side * Math.cos(a) * (g + h), y + Math.sin(a) * (g + h) * (a < 0 ? squash : 1), F.Z(s) - z];
      }, text, tall, { mat: ink, h: q ? 0.02 : 0.008, step: q ? 0.3 : 0.09, middle: true, bold: 0.19 });
    }
}
/** The piece between an engine and the wing, or the fuselage for engines at the back. */
const pylon = (m, S, q, mat) => wing(m, S, { n: [10, 5, 2][q], k: 1, camber: 0, mat, root: true });

/** A propeller engine under a wing. */
function turboprop(m, F, E, S, q) {
  const n = [32, 16, 8][q],
    { x, y, s, prof, mat = S.paint } = E,
    M = [26, 12, 5][q],
    W = curve(prof.map(p => [p[0], p[1]])),
    T = curve(prof.map(p => [p[0], p[2]])),
    B = curve(prof.map(p => [p[0], p[3]])),
    e = prof.at(-1)[0];
  skin(m, Array.from({ length: M + 1 }, (_, i) => {
    const d = e * (i / M) ** 1.25;
    return Array.from({ length: n }, (_, j) => {
      const a = (j / n) * TAU,
        [u, v] = [Math.sin(a), Math.cos(a)],
        p = 2 / 2.4;
      return [x + Math.sign(u) * Math.abs(u) ** p * W(d), y + (T(d) + B(d)) / 2 + Math.sign(v) * Math.abs(v) ** p * ((T(d) - B(d)) / 2), F.Z(s + d)];
    });
  }), mat, { wrap: true, flip: true });
  const c = [x, y, F.Z(s)],
    { R, blades } = E;
  turned(m, c, [0, 0, 1], [[-0.02, 0.62], [0, 0]], q ? 10 : 24, () => BLACK); // the dark gap behind the spinner
  turned(m, c, [0, 0, 1], [[-0.05, 0.3], [0.12, 0.285], [0.35, 0.215], [0.52, 0.11], [0.58, 0]], q ? 10 : 24, () => E.hub ?? metal('#9a9da0'));
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * TAU + 0.35,
      r = [Math.sin(a), Math.cos(a), 0],
      t = [Math.cos(a), -Math.sin(a), 0];
    const at = (f, k) => {
      const rad = mix(0.22, R, f),
        ch = E.chord * (f < 0.25 ? mix(0.45, 1, f / 0.25) : f > 0.85 ? mix(1, 0.5, (f - 0.85) / 0.15) : 1),
        w = mix(0.9, 0.35, f), // turned out of the wind towards the hub
        sweep = -0.12 * f * f;
      return add(add(c, mul(r, rad)), add(mul(t, k * ch * Math.cos(w) + sweep), [0, 0, 0.1 + k * ch * Math.sin(w)]));
    };
    const K = [8, 4, 1][q],
      tipAt = E.tip ? K - 1 : K;
    for (const [i0, i1, c0] of [[0, tipAt, E.bladeMat ?? flat('#1d1f21')], [tipAt, K, E.tip]]) {
      if (i0 === i1) continue;
      const rows = Array.from({ length: i1 - i0 + 1 }, (_, i) => [-0.5, 0.5].map(k => at((i + i0) / K, k)));
      skin(m, rows, c0, { flip: true });
      skin(m, rows.map(l => l.map(p => add(p, [0, 0, -0.012]))), c0);
    }
  }
  if (q < 2) { // the air intake under the spinner, and the exhaust
    const [iw, iy] = E.intake ?? [0.3, -0.36];
    lid(m, rounded(iw * 2, 0.2, 0.09, 3).map(([u, v]) => [x + u, y + iy + v, F.Z(s) + 0.005 - 0.001]), DARK, [0, 0, 1]);
    if (E.exhaust) {
      const [ex, ey, es] = E.exhaust;
      turned(m, [x + ex, y + ey, F.Z(es)], norm([ex * 0.8, 0.05, -1]), [[-0.4, 0.2], [0.25, 0.2], [0.25, 0.17], [-0.1, 0.16]], 16,
        i => (i < 1 ? STEEL : DARK));
    }
  }
}

/** One leg of the landing gear with its wheels on one axle, or on two for `bogie`. Its foot is on the ground. */
export function leg(m, F, G, q, nose = false) {
  const { x = 0, s, top, r, w, gap, lean = 0 } = G,
    z = F ? F.Z(s) : s,
    axle = [x, r * 0.985, z],
    head = [x, top, z + lean],
    n = [14, 8, 4][q];
  const way = norm(sub(head, axle)),
    along = d => add(axle, mul(way, d)),
    H = Math.hypot(...sub(head, axle));
  tube(m, along(H * 0.42), head, nose ? 0.085 : 0.13, GEAR, n);
  tube(m, axle, along(H * 0.5), nose ? 0.055 : 0.085, OLEO, n);
  const rows = G.bogie ? [G.bogie / 2, -G.bogie / 2] : [0];
  if (G.bogie) rod(m, add(axle, [0, 0, G.bogie / 2]), add(axle, [0, 0, -G.bogie / 2]), 0.08, GEAR, n);
  for (const d of rows) {
    if (q < 2) tube(m, add(axle, [-gap / 2, 0, d]), add(axle, [gap / 2, 0, d]), 0.06, GEAR, 8);
    for (const k of gap ? [1, -1] : [0]) {
      const h = new Mesh();
      wheel(h, [gap / 2, 0, 0], r, w, q, { rim: G.rim ?? 0.55 });
      join(m, k < 0 ? mirrored(h) : h, add(axle, [0, 0, d]));
    }
  }
  if (q === 2) return;
  // torque links behind the leg, and the brace
  const back = nose ? 1 : -1,
    a = along(0.12),
    b = along(H * 0.27),
    c = along(H * 0.43),
    k = add(b, [0, 0, 0.27 * back]);
  for (const d of [-0.05, 0.05]) {
    rod(m, add(a, [d, 0, 0]), add(k, [d * 0.4, 0, 0]), 0.022, GEAR, 6);
    rod(m, add(k, [d * 0.4, 0, 0]), add(c, [d, 0, 0]), 0.022, GEAR, 6);
  }
  if (G.brace) rod(m, along(H * 0.5), G.brace, 0.05, GEAR, 8);
  if (q === 0) {
    pipe(m, [add(along(0.1), [0.07, 0, 0.05]), add(along(H * 0.4), [0.13, 0, 0.1]), add(along(H * 0.95), [0.1, 0, 0.12])], 0.012, BLACK, 5); // brake hoses
    pipe(m, [add(along(0.1), [-0.07, 0, 0.05]), add(along(H * 0.45), [-0.12, 0, 0.09]), add(along(H * 0.95), [-0.09, 0, 0.1])], 0.012, BLACK, 5);
    // taxi lights
    if (nose) for (const d of [-0.13, 0.13]) turned(m, add(along(H * 0.62), [d, 0, 0.1]), [0, 0, 1],
      [[-0.08, 0.03], [0, 0.085], [0.03, 0.085], [0.03, 0]], 14, i => (i < 2 ? GEAR : LENS('#c9d0d2')));
  }
}
/** a thin plate with two sides, such as the door of a wheel bay */
function plate(m, pts, d, mat, inner = mat) {
  const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))),
    b = pts.map(p => add(p, mul(n, -d)));
  face(m, pts, mat);
  face(m, [...b].reverse(), inner);
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length;
    face(m, [p, b[i], b[j], pts[j]], mat);
  });
}

/** Lines on a wing between moving parts, on its upper side: pairs of [part of the span, part of the chord]. */
const seams = (m, at, list, q) => {
  for (const l of list) {
    const pts = l.slice(1).flatMap((p, i) => Array.from({ length: 6 }, (_, k) => mixv(l[i], p, k / 6))).concat([l.at(-1)]);
    const P = pts.map(([f, x]) => at(f, x, 0.006));
    skin(m, P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        d = norm(sub(b, a)),
        w = norm(cross([0, 1, 0], d));
      return [add(p, mul(w, -0.012)), add(p, mul(w, 0.012))];
    }), GAP);
  }
};

/** One aircraft. */
export function aircraft(S, q) {
  const m = new Mesh(),
    F = hull(S),
    G = S.grey ?? metal('#c2c6c8'),
    N = [14, 7, 3][q],
    put = l => l.map(([x, y, s, c, t, o = {}]) => ({ p: [x, F.belly + y, F.Z(s)], c, t, ...o }));
  fuselage(m, F, S, q);
  windows(m, F, S, q);
  doors(m, F, S, q);
  if (S.fairing) fairing(m, F, S.fairing, S, q);
  const spans = (l, k) => l.map((s, i) => ({ ...s, k: i ? [k[0], k[1], 1][q] : undefined }));
  for (const W of S.wings) {
    const h = new Mesh(),
      list = put(W.sections),
      body = W.tipFrom ?? list.length - 1;
    const at = wing(h, spans(list.slice(0, body + 1), [5, 2]),
      { n: N, mat: W.mat ?? G, front: q === 2 ? undefined : W.front ?? BARE, camber: W.camber ?? 0.014, tip: !W.tipFrom });
    if (W.tipFrom) wing(h, spans(list.slice(body), [q ? 2 : 4, 2]), { n: N, mat: W.tipMat, camber: 0 });
    if (q === 0 && W.seams) seams(h, at, W.seams, q);
    if (q < 2)
      for (const [f, x0, len, r] of W.pods ?? []) { // covers of the flap tracks
        const p = at(f, x0, -r * 0.35, false),
          k = q ? 5 : 9,
          b = q ? 8 : 14;
        skin(h, Array.from({ length: k + 1 }, (_, i) => Array.from({ length: b }, (_, j) => {
          const t = i / k,
            a = (j / b) * TAU,
            w = r * Math.max(0.02, Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.02)) ** 0.6);
          return add(p, [Math.sin(a) * w * 0.62, Math.cos(a) * w * 1.15 - 0.02 - t * r * 0.3, -t * len]);
        })), W.podMat ?? W.mat ?? G, { wrap: true, flip: true });
      }
    if (W.lamp && q === 0) {
      const p = add([W.lamp[0], F.belly + W.lamp[1], F.Z(W.lamp[2])], [0, 0, 0]);
      box(h, add(p, [-0.03, -0.03, -0.1]), add(p, [0.03, 0.03, 0.1]), LENS('#3a6b45'));
    }
    join(m, h);
    join(m, mirrored(h));
  }
  // fin
  {
    const V = S.fin,
      list = V.sections.map(([y, s, c, t]) => ({ p: [0, F.belly + y, F.Z(s)], c, t, up: [1, 0, 0] }));
    wing(m, spans(list, [5, 2]).map(p => ({ ...p })), { n: N, mat: V.mat ?? S.paint, camber: 0, front: q < 2 ? V.front : undefined });
    const side = (y, s, h) => { // half its thickness there, for lettering
      let i = 1;
      while (i < V.sections.length - 1 && y > V.sections[i][0]) i++;
      const [a, b] = [V.sections[i - 1], V.sections[i]],
        f = (y - a[0]) / (b[0] - a[0]),
        [, s0, c, t] = mixv(a.slice(0, 4), b.slice(0, 4), f),
        x = sat((s - s0) / c);
      return 5 * t * c * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4) + h;
    };
    if (q < 2) {
      for (const T of V.titles ?? [])
        for (const k of [1, -1])
          letters(m, (u, v, h) => {
            const s = T.s + (k > 0 ? u : -u),
              y = T.y + v;
            return [k * side(y, s, h), F.belly + y, F.Z(s)];
          }, T.text, T.tall, { mat: T.mat, h: q ? 0.02 : 0.007, step: q ? 0.5 : 0.15, middle: true, bold: T.bold ?? 0.19 });
      if (q === 0 && V.rudder)
        for (const k of [1, -1]) {
          const P = Array.from({ length: 13 }, (_, i) => mixv(V.rudder[0], V.rudder[1], i / 12));
          skin(m, P.map(([y, s]) => [-0.009, 0.009].map(d => [k * side(y, s + d * k, 0.005), F.belly + y, F.Z(s + d * k)])), GAP, { flip: true });
        }
    }
    for (const b of V.extra ?? []) b(m, F, side, q);
  }
  // tailplane
  {
    const h = new Mesh(),
      at = wing(h, spans(put(S.tailplane.sections), [3, 1]), { n: N, mat: S.tailplane.mat ?? G, front: q === 2 ? undefined : S.tailplane.front ?? BARE,
        camber: 0 });
    if (q === 0) seams(h, at, [[[0.12, 0.7], [0.97, 0.7]]], q);
    join(m, h);
    join(m, mirrored(h));
  }
  for (const E of S.engines ?? []) {
    for (const k of E.single ? [1] : [1, -1]) engine(m, F, { ...E, x: E.x * k }, S, q);
    if (E.pylon) both(m, h => pylon(h, E.pylon.map(([x, y, s, c, t, up]) => ({ p: [x, F.belly + y, F.Z(s)], c, t, up: up ?? [1, 0, 0] })), q,
      E.pylonMat ?? G));
  }
  for (const E of S.props ?? []) for (const k of [1, -1]) turboprop(m, F,
    { ...E, x: E.x * k, exhaust: E.exhaust && [E.exhaust[0] * k, E.exhaust[1], E.exhaust[2]] }, S, q);
  for (const g of S.gear) {
    const legs = new Mesh();
    leg(legs, F, g, q, !g.x);
    join(m, legs);
    if (g.x) join(m, mirrored(legs));
    if (g.doors && q < 2) {
      if (g.x) both(m, h => plate(h, g.doors.map(([x, y, s]) => [x, F.belly + y, F.Z(s)]), 0.03, S.paint, GEAR));
      else both(m, h => plate(h, g.doors.map(([x, y, s]) => [x, F.belly + y, F.Z(s)]), 0.02, g.doorMat ?? S.paint, GEAR));
    }
    if (g.bay && q < 2) { // the dark hole that the leg comes out of
      const [w, s0, s1, y = -0.004] = g.bay,
        P = (a, s) => [a, F.belly + F.B(s) + y, F.Z(s)];
      face(m, [P(-w, s0), P(-w, s1), P(w, s1), P(w, s0)].reverse(), DARK, [0, -1, 0]);
    }
  }
  if (S.titles)
    for (const T of S.titles)
      for (const side of [1, -1]) {
        if (q === 2 && T.tall < 0.8) continue;
        const L = T.len ?? 0; // the first letter is at the nose on the left side, and at the back on the right one
        letters(m, F.page(side > 0 ? T.s : T.s + L, T.y, side), T.text, T.tall,
          { mat: T.mat, bold: T.bold ?? 0.17, gap: T.gap ?? 0.12, slant: T.slant ?? 0, h: [0.008, 0.022, 0.06][q], step: [0.12, 0.3, 0.7][q] });
      }
  if (q === 0) {
    for (const [s, h, c, a = 0] of S.blades ?? []) { // aerials: small fins on the back and below
      const p = F.at(s, a),
        up = a > 1 ? -1 : 1;
      wing(m, [{ p: add(p, [0, -0.02 * up, 0]), c, t: 0.12, up: [up, 0, 0] },
        { p: add(p, [0, h * up, -c * 0.6]), c: c * 0.5, t: 0.12, up: [up, 0, 0] }], { n: 4, k: 1, camber: 0, mat: S.paint });
    }
    for (const [s, y] of S.probes ?? [])
      for (const side of [1, -1]) {
        const a = side * F.angle(s, y),
          p = F.at(s, a),
          o = F.normal(s, a);
        rod(m, p, add(p, mul(o, 0.1)), 0.016, STEEL, 6);
        rod(m, add(p, mul(o, 0.1)), add(add(p, mul(o, 0.1)), [0, 0, 0.2]), 0.011, STEEL, 6);
        lid(m, rounded(0.2, 0.2, 0.099, 4).map(([u, v]) => F.page(s, y, side)(u, v, 0.004)), RIM, o);
      }
    for (const [s, a, c] of S.beacons ?? []) {
      const p = F.at(s, a);
      turned(m, p, F.normal(s, a), [[-0.01, 0.09], [0.05, 0.085], [0.1, 0.05], [0.115, 0]], 14, () => LENS(c));
    }
  }
  for (const P of S.pods ?? []) for (const k of P.x ? [1, -1] : [1]) pod(m, F, { ...P, x: (P.x ?? 0) * k }, S, q);
  for (const f of S.extra ?? []) f(m, F, q);
  return m;
}
