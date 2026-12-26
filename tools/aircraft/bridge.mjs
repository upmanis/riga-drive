// Passenger boarding bridges of piers B and C: a fixed walkway from the pier, a round house on a column, a tunnel of three parts that slide into each
// other, and a cab at the door
// of the aircraft with a stair to the ground. Large panes in grey frames, as open photographs of Riga airport show them; where they stand: data/airport-
// stands.json.
import { BLACK, DARK, LENS, M, Mesh, TAU, add, box, cross, face, flat, metal, mix, mul, norm, rod, sub, turned, tube, wheel, join } from './kit.mjs';

const FRAME = metal('#8f969a'),
  WALL = metal('#b9bfc2'),
  PANE = [M.TGLASS, [0.05, 0.085, 0.08], [0, 0]],
  LEG = metal('#767c80'),
  TREAD = metal('#7e8486'),
  BELLOWS = flat('#2a2c2e'),
  YELLOW = flat('#c9a11d');

/** A box along a line: a and b are the middle of its floor at each end; u across, v up, t from a to b in metres. */
function beam(m, a, b) {
  const d = norm(sub(b, a)),
    r = norm(cross([0, 1, 0], d)),
    w = cross(d, r),
    L = Math.hypot(...sub(b, a)),
    at = (u, v, t) => add(a, add(mul(r, u), add(mul(w, v), mul(d, t))));
  const boxed = (u0, u1, v0, v1, t0, t1, mat, ends = true) => {
    for (const [n, c] of [
      [
        mul(r, 1),
        [
          [u1, v0, t0],
          [u1, v0, t1],
          [u1, v1, t1],
          [u1, v1, t0],
        ],
      ],
      [
        mul(r, -1),
        [
          [u0, v0, t0],
          [u0, v0, t1],
          [u0, v1, t1],
          [u0, v1, t0],
        ],
      ],
      [
        w,
        [
          [u0, v1, t0],
          [u1, v1, t0],
          [u1, v1, t1],
          [u0, v1, t1],
        ],
      ],
      [
        mul(w, -1),
        [
          [u0, v0, t0],
          [u1, v0, t0],
          [u1, v0, t1],
          [u0, v0, t1],
        ],
      ],
      ...(ends
        ? [
            [
              d,
              [
                [u0, v0, t1],
                [u1, v0, t1],
                [u1, v1, t1],
                [u0, v1, t1],
              ],
            ],
            [
              mul(d, -1),
              [
                [u0, v0, t0],
                [u1, v0, t0],
                [u1, v1, t0],
                [u0, v1, t0],
              ],
            ],
          ]
        : []),
    ])
      face(
        m,
        c.map(p => at(...p)),
        mat,
        n,
      );
  };
  return { at, boxed, L, r, d, w };
}
/** A stretch of glazed walkway, W wide and H high, from t0 to t1. */
function walkway(B, t0, t1, W, H, q) {
  const h = W / 2;
  B.boxed(-h, h, -0.35, 0, t0, t1, WALL);
  B.boxed(-h, h, H, H + 0.25, t0, t1, WALL);
  B.boxed(-h + 0.04, h - 0.04, 0, H, t0 + 0.01, t1 - 0.01, PANE);
  if (q === 2) return;
  const n = Math.max(1, Math.round((t1 - t0) / 1.55)),
    e = 0.05;
  for (const s of [1, -1]) {
    const x = s * h,
      [a, b] = s > 0 ? [x - e, x] : [x, x + e];
    for (let i = 0; i <= n; i++) {
      const t = mix(t0 + 0.04, t1 - 0.04, i / n);
      B.boxed(a, b, 0, H, t - 0.04, t + 0.04, FRAME, false);
    }
    for (const v of q ? [0] : [0, 1.02, H - 0.09]) B.boxed(a, b, v, v + 0.09, t0, t1, FRAME, false);
  }
  B.boxed(-h - 0.02, h + 0.02, -0.4, -0.05, t0, t0 + 0.14, FRAME);
  B.boxed(-h - 0.02, h + 0.02, -0.4, -0.05, t1 - 0.14, t1, FRAME);
  B.boxed(-h - 0.02, h + 0.02, H, H + 0.3, t0, t0 + 0.14, FRAME);
  B.boxed(-h - 0.02, h + 0.02, H, H + 0.3, t1 - 0.14, t1, FRAME);
}
/** A sheet with a thickness: the four corners c, and the same four moved by d on its other side; mat in front, other behind and round the edge. */
function thick(m, c, d, mat, other, edges = [0, 1, 2, 3]) {
  const b = c.map(p => add(p, d)),
    mid = mul(
      [...c, ...b].reduce((s, p) => add(s, p), [0, 0, 0]),
      1 / 8,
    );
  face(m, c, mat, norm(mul(d, -1)));
  face(m, b, other, norm(d));
  for (const i of edges) {
    const j = (i + 1) % 4,
      q = [c[i], c[j], b[j], b[i]],
      n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0]))),
      o = sub(mul(add(q[0], q[2]), 0.5), mid);
    face(m, q, other, n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? mul(n, -1) : n);
  }
}
/** Stair with a landing half way from the door of the cab to the ground. at: [x, y, z] of its top; d: the way down. */
function stair(m, at, d, q) {
  const r = norm(cross([0, 1, 0], d)),
    n = Math.round(at[1] / 0.19),
    run = 0.24,
    w = 0.45;
  const P = (i, u, v) => add([at[0], 0, at[2]], add(mul(r, u), add(mul(d, 0.9 + i * run), [0, at[1] * (1 - i / n) + v, 0])));
  thick(
    m,
    [
      [0, -w],
      [0, w],
      [0.9, w],
      [0.9, -w],
    ].map(([t, u]) => add(at, add(mul(r, u), mul(d, t)))),
    [0, -0.06, 0],
    TREAD,
    DARK,
  );
  if (q === 2) {
    const c = [P(0, -w, 0), P(0, w, 0), P(n, w, 0), P(n, -w, 0)];
    face(m, c, TREAD, norm(add([0, 1, 0], d)));
    face(
      m,
      c.map(p => add(p, [0, -0.05, 0])),
      DARK,
      norm(sub([0, -1, 0], d)),
    );
  } else
    for (let i = 0; i < n; i++) {
      const c = [P(i, -w, 0), P(i, w, 0), P(i + 1, w, at[1] / n), P(i + 1, -w, at[1] / n)].map(p => add(p, [0, -at[1] / n, 0]));
      thick(m, c, [0, -0.035, 0], TREAD, DARK, [0, 2]);
    }
  for (const u of [-w, w]) {
    for (const s of [1, -1])
      face(
        m,
        [P(0, u, -0.26), P(n, u, -0.2), P(n, u, 0.02), P(0, u, 0.02)].map(p => add(p, mul(r, s * 0.006))),
        LEG,
        mul(r, s),
      );
    if (q === 2) continue;
    rod(m, P(0, u, 1), P(n, u, 1), 0.024, YELLOW, 6);
    rod(m, add(at, add(mul(r, u), [0, 1, 0])), P(0, u, 1), 0.024, YELLOW, 6);
    for (let i = 0; i <= n; i += q ? 6 : 3) tube(m, P(i, u, 0), P(i, u, 1), 0.018, LEG, 5);
  }
}
/** B: { root, turn, cab: [x, z] in map metres, floor: height at the pier, sill: at the cab, face: the way the cab looks, stairs: 1 towards +x, -1 the
 * other way }, all heights above the ground.
 *  The origin of the model is the ground under the round house, its axes those of the map. */
export function bridge(S, q) {
  const m = new Mesh(),
    o = S.turn,
    at = ([x, z], y) => [x - o[0], y, z - o[1]],
    n = [36, 18, 10][q];
  const root = at(S.root, S.floor),
    mid = at(o, S.floor),
    H = 2.6;
  {
    const B = beam(m, root, mid);
    walkway(B, -0.6, B.L - 1.7, 2.7, H, q);
  }
  // the round house on its column
  const drum = (c, R, y0, y1, mat, k = 1) => {
    turned(
      m,
      c,
      [0, 1, 0],
      [
        [y0, 0],
        [y0, R],
        [y1, R],
        [y1 + 0.12 * k, R - 0.12],
        [y1 + 0.2 * k, 0],
      ],
      n,
      () => mat,
    );
  };
  drum(mid, 2.05, -0.45, H + 0.2, WALL);
  if (q < 2)
    for (const y of [0.9, 1.75])
      turned(
        m,
        mid,
        [0, 1, 0],
        [
          [y, 2.055],
          [y + 0.06, 2.075],
          [y + 0.12, 2.055],
        ],
        n,
        () => FRAME,
      );
  turned(
    m,
    [0, 0, 0],
    [0, 1, 0],
    [
      [0, 1.05],
      [0.35, 1.05],
      [0.4, 0.95],
      [0.4, 0.42],
      [S.floor - 0.9, 0.42],
      [S.floor - 0.45, 1.3],
    ],
    n,
    i => (i < 3 ? flat('#8b8a85') : LEG),
  );
  if (S.stairs) {
    // a closed stair from the round house down to the apron, along the pier
    const w = norm(cross([0, 1, 0], norm(sub(mid, root)))),
      way = mul(w, Math.sign(w[0]) === Math.sign(S.stairs) ? 1 : -1),
      B = beam(m, add(mid, mul(way, 1.7)), [mid[0] + way[0] * 7.4, 0.5, mid[2] + way[2] * 7.4]);
    walkway(B, 0, B.L, 2.3, 2.3, q);
    box(m, [mid[0] + way[0] * 8 - 0.95, 0, mid[2] + way[2] * 8 - 1.2], [mid[0] + way[0] * 8 + 0.95, 2.9, mid[2] + way[2] * 8 + 1.2], WALL);
    face(
      m,
      [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 2.1],
        [-0.5, 2.1],
      ].map(([u, v]) => add(mid, [way[0] > 0 ? 8.965 : -8.965, v - mid[1], way[2] * 8 + u])),
      DARK,
      [Math.sign(way[0]), 0, 0],
    );
  }
  if (!S.cab) return m;
  const cab = at(S.cab, S.sill);
  // tunnel: the wide parts slide over the narrow one towards the aircraft
  const flatWay = norm([cab[0] - mid[0], 0, cab[2] - mid[2]]),
    a = add(mid, mul(flatWay, 1.75)),
    b = add(cab, mul(flatWay, -1.55)),
    T = beam(m, a, b),
    parts = [
      [0, 0.42, 2.45, 2.35],
      [0.36, 0.74, 2.75, 2.55],
      [0.68, 1, 3.05, 2.75],
    ];
  for (const [f0, f1, W, h] of parts) {
    const P = beam(m, add(a, [0, (2.35 - h) / 2, 0]), add(b, [0, (2.35 - h) / 2, 0]));
    walkway(P, f0 * T.L, f1 * T.L, W, h, q);
  }
  // the drive: a frame round the widest part on two pairs of wheels
  {
    const t = T.L * 0.79,
      w = [flatWay[2], 0, -flatWay[0]],
      f = T.at(0, 0, t),
      foot = u => [f[0] + w[0] * u, 0, f[2] + w[2] * u];
    for (const u of [-1.85, 1.85]) {
      rod(m, add(foot(u), [0, 1, 0]), add(foot(u), [0, f[1] + 2.9, 0]), 0.17, LEG, q ? 6 : 14);
      if (q === 0) rod(m, add(foot(u), [0, 1, 0]), add(foot(u), [0, 1.9, 0]), 0.22, YELLOW, 14);
    }
    rod(m, add(foot(-1.95), [0, f[1] + 2.95, 0]), add(foot(1.95), [0, f[1] + 2.95, 0]), 0.16, LEG, q ? 5 : 10);
    rod(m, add(foot(-1.9), [0, 1, 0]), add(foot(1.9), [0, 1, 0]), 0.2, LEG, q ? 5 : 10);
    const pair = new Mesh();
    for (const u of [-1.2, 1.2])
      for (const s of [-0.36, 0.36]) {
        const h = new Mesh();
        wheel(h, [0, 0, 0], 0.5, 0.34, q);
        join(pair, h, [u + s, 0.5, 0], s < 0 ? Math.PI : 0);
      }
    rod(pair, [-1.2, 0.5, 0], [1.2, 0.5, 0], 0.12, LEG, 6);
    join(m, pair, [f[0], 0, f[2]], Math.atan2(flatWay[0], flatWay[2]));
  }
  // cab: a round room with a corrugated back, open to the aircraft under a folding hood
  const look = norm([S.face[0], 0, S.face[1]]),
    ang = Math.atan2(look[0], look[2]),
    R = 1.75,
    k = [40, 20, 10][q];
  drum(add(cab, [0, -0.35, 0]), R, 0, 0.3, WALL, 0.2);
  drum(add(cab, [0, 2.45, 0]), R + 0.05, 0, 0.18, WALL);
  for (let i = 0; i < k; i++) {
    const [a0, a1] = [i, i + 1].map(j => ang + 0.95 + (j / k) * (TAU - 1.9)),
      rr = j => R - (q === 0 && j % 2 ? 0.05 : 0),
      p = (x, r, y) => add(cab, [Math.sin(x) * r, y, Math.cos(x) * r]),
      c = [p(a0, rr(i), 0), p(a1, rr(i + 1), 0), p(a1, rr(i + 1), 2.5), p(a0, rr(i), 2.5)],
      nn = norm([Math.sin((a0 + a1) / 2), 0, Math.cos((a0 + a1) / 2)]);
    const glass = Math.abs(i / k - 0.14) < 0.07 || Math.abs(i / k - 0.86) < 0.07;
    // the wall is 5 cm thick; its edge shows at the opening
    thick(m, c, mul(nn, -0.05), glass ? PANE : WALL, WALL, [...(i ? [] : [3]), ...(i === k - 1 ? [1] : [])]);
  }
  const side = [look[2], 0, -look[0]],
    hood = (u, v, t) => add(cab, add(mul(side, u), add(mul(look, t), [0, v, 0]))),
    folds = [9, 4, 1][q],
    t0 = R * 0.55,
    t1 = S.reach ?? 2.3;
  for (let i = 0; i < folds; i++) {
    const [z0, z1] = [i, i + 1].map(j => mix(t0, t1, j / folds)),
      g = (z, b, e) =>
        [
          [-1.62 - b, -0.1],
          [-1.62 - b, 2.75 + b],
          [1.62 + b, 2.75 + b],
          [1.62 + b, -0.1],
        ].map(([u, v]) => hood(u, v - (z === t1 ? e : 0), z));
    for (const [s, e, d0, d1] of [
      [z0, (z0 + z1) / 2, 0, 0.14],
      [(z0 + z1) / 2, z1, 0.14, 0],
    ]) {
      const A = g(s, d0, 0),
        B = g(e, d1, 0);
      for (let j = 0; j < 3; j++) {
        const n0 = j === 0 ? mul(side, -1) : j === 1 ? [0, 1, 0] : side,
          c = [A[j], B[j], B[j + 1], A[j + 1]];
        thick(m, c, mul(n0, -0.05), BELLOWS, DARK, [...(e === t1 ? [1] : []), ...(s === t0 ? [3] : []), ...(j === 0 ? [0] : j === 2 ? [2] : [])]);
      }
    }
  }
  {
    // floor out to the aircraft, with a rubber edge
    const c = [
      [-1.5, t0 - 0.6],
      [1.5, t0 - 0.6],
      [1.5, t1],
      [-1.5, t1],
    ];
    face(
      m,
      c.map(([u, t]) => hood(u, -0.02, t)),
      DARK,
      [0, 1, 0],
    );
    face(
      m,
      c.map(([u, t]) => hood(u, -0.3, t)),
      LEG,
      [0, -1, 0],
    );
    face(m, [hood(-1.5, -0.3, t1), hood(1.5, -0.3, t1), hood(1.5, -0.02, t1), hood(-1.5, -0.02, t1)], BLACK, look);
    for (const s of [1, -1])
      face(m, [hood(1.5 * s, -0.3, t0 - 0.6), hood(1.5 * s, -0.3, t1), hood(1.5 * s, -0.02, t1), hood(1.5 * s, -0.02, t0 - 0.6)], LEG, mul(side, s));
    // the dark inside, so that nobody looks through the tunnel
    face(m, [hood(-1.3, 0, -0.6), hood(1.3, 0, -0.6), hood(1.3, 2.4, -0.6), hood(-1.3, 2.4, -0.6)], DARK, look);
  }
  {
    // the stair for the people on the apron starts beside the end of the tunnel
    const s = S.stair ?? 1,
      p = T.at(s * 1.52, 0, T.L - 1.1),
      w = mul([flatWay[2], 0, -flatWay[0]], s);
    stair(
      m,
      add([p[0], p[1], p[2]], mul(flatWay, 0)),
      norm(add(mul(w, 0.35), mul(flatWay, -1))).map((v, i) => (i === 1 ? 0 : v)),
      q,
    );
  }
  if (q < 2)
    turned(
      m,
      add(cab, [0, 2.75, 0]),
      [0, 1, 0],
      [
        [0, 0.09],
        [0.12, 0.08],
        [0.16, 0],
      ],
      10,
      () => LENS('#d9801a'),
    );
  return m;
}
