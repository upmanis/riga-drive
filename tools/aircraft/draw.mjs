// Draws an aircraft or a vehicle of the apron without the game, checks its size and counts its triangles.
// usage: node tools/aircraft/draw.mjs a220 out.png [view] [--lod=0]    view: front34 rear34 side front top low, or turn,tilt,distance,x,y,z[,opening
//     angle] in degrees and metres
//        node tools/aircraft/draw.mjs --stands=x,z,turn[,height[,angle]] out.png    what stands on the apron, as seen from a place of the map (0 looks
//     north, 90 east)
// Faces seen from behind are magenta: in the game they are invisible.
import { writeFileSync } from 'node:fs';
import { M, cross, norm, sub } from './kit.mjs';
import { png } from '../photo/preview.mjs';

const GLOSS = new Set([M.PAINT, M.TGLASS, M.TLAMP]);
/** list: [{ m, x, y, z, yaw }]; cam: { eye, to, angle } */
export function draw(list, cam, W = 1600, H = 900, { ss = 2, box } = {}) {
  const w = W * ss,
    h = H * ss,
    zb = new Float32Array(w * h),
    f = norm(sub(cam.to, cam.eye)),
    r = norm(cross(f, [0, 1, 0])),
    u = cross(r, f),
    k = h / 2 / Math.tan((cam.angle * Math.PI) / 360),
    col = new Float32Array(w * h * 3),
    pos = new Float32Array(w * h * 3),
    nor = new Float32Array(w * h * 3).fill(0),
    kind = new Uint8Array(w * h);
  const sun = norm(cam.sun ?? [-0.5, 0.62, 0.45]);
  // everything in one list of corners
  const P = [],
    I = [];
  for (const { m, x = 0, y = 0, z = 0, yaw = 0 } of list) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      b = P.length / 10;
    for (let o = 0; o < m.v.length; o += 14) {
      const v = m.v;
      P.push(
        v[o] * c + v[o + 2] * s + x,
        v[o + 1] + y,
        v[o + 2] * c - v[o] * s + z,
        v[o + 3] * c + v[o + 5] * s,
        v[o + 4],
        v[o + 5] * c - v[o + 3] * s,
        v[o + 8],
        v[o + 9],
        v[o + 10],
        v[o + 11],
      );
    }
    for (const i of m.i) I.push(i + b);
  }
  // shadows: the scene as the sun sees it
  const R = 2048,
    sr = norm(cross(sun, [0, 1, 0])),
    su = cross(sr, sun),
    B = box ?? 24,
    mid = cam.focus ?? cam.to,
    S = new Float32Array(R * R).fill(-1e9);
  const toS = (a, b, c) => {
    const d = [a - mid[0], b - mid[1], c - mid[2]];
    return [
      ((d[0] * sr[0] + d[1] * sr[1] + d[2] * sr[2]) / B / 2 + 0.5) * R,
      ((d[0] * su[0] + d[1] * su[1] + d[2] * su[2]) / B / 2 + 0.5) * R,
      d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2],
    ];
  };
  const tri = (A, C, D, w, h, hit) => {
    const ar = (C[0] - A[0]) * (D[1] - A[1]) - (C[1] - A[1]) * (D[0] - A[0]);
    if (Math.abs(ar) < 1e-9) return;
    const x0 = Math.max(0, Math.ceil(Math.min(A[0], C[0], D[0]) - 0.5)),
      x1 = Math.min(w - 1, Math.max(A[0], C[0], D[0]) - 0.5),
      y0 = Math.max(0, Math.ceil(Math.min(A[1], C[1], D[1]) - 0.5)),
      y1 = Math.min(h - 1, Math.max(A[1], C[1], D[1]) - 0.5);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5,
          py = y + 0.5,
          b = ((px - A[0]) * (D[1] - A[1]) - (py - A[1]) * (D[0] - A[0])) / ar,
          c = ((C[0] - A[0]) * (py - A[1]) - (C[1] - A[1]) * (px - A[0])) / ar,
          a = 1 - b - c;
        if (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) hit(y * w + x, a, b, c, ar);
      }
  };
  const at = i => [P[i * 10], P[i * 10 + 1], P[i * 10 + 2]];
  for (let t = 0; t < I.length; t += 3) {
    const q = [0, 1, 2].map(j => toS(...at(I[t + j])));
    tri(...q, R, R, (o, a, b, c) => {
      const d = a * q[0][2] + b * q[1][2] + c * q[2][2];
      if (d > S[o]) S[o] = d;
    });
  }
  const view = p => {
    const d = sub(p, cam.eye);
    return [d[0] * r[0] + d[1] * r[1] + d[2] * r[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2], d[0] * f[0] + d[1] * f[1] + d[2] * f[2]];
  };
  for (let t = 0; t < I.length; t += 3) {
    let poly = [0, 1, 2].map(j => ({ v: view(at(I[t + j])), b: [+(j === 0), +(j === 1), +(j === 2)] }));
    const NEAR = 0.1;
    if (poly.some(p => p.v[2] < NEAR)) {
      const out = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length];
        if (p.v[2] >= NEAR) out.push(p);
        if (p.v[2] >= NEAR !== q.v[2] >= NEAR) {
          const s = (NEAR - p.v[2]) / (q.v[2] - p.v[2]);
          out.push({ v: p.v.map((v, j) => v + (q.v[j] - v) * s), b: p.b.map((v, j) => v + (q.b[j] - v) * s) });
        }
      });
      poly = out;
    }
    for (let n = 1; n + 1 < poly.length; n++) {
      const T = [poly[0], poly[n], poly[n + 1]],
        s = T.map(({ v }) => [w / 2 + (v[0] / v[2]) * k, h / 2 - (v[1] / v[2]) * k, 1 / v[2]]);
      tri(...s, w, h, (o, a, b, c, ar) => {
        const d = a * s[0][2] + b * s[1][2] + c * s[2][2];
        if (d <= zb[o]) return;
        zb[o] = d;
        const e = [(a * s[0][2]) / d, (b * s[1][2]) / d, (c * s[2][2]) / d],
          B3 = [0, 1, 2].map(j => e[0] * T[0].b[j] + e[1] * T[1].b[j] + e[2] * T[2].b[j]);
        for (let j = 0; j < 3; j++) {
          let p = 0,
            nn = 0,
            cc = 0;
          for (let g = 0; g < 3; g++) {
            const i = I[t + g] * 10;
            p += B3[g] * P[i + j];
            nn += B3[g] * P[i + 3 + j];
            cc += B3[g] * P[i + 6 + j];
          }
          pos[o * 3 + j] = p;
          nor[o * 3 + j] = nn;
          col[o * 3 + j] = cc;
        }
        kind[o] = ar < 0 ? P[I[t] * 10 + 9] + 1 : 255;
      });
    }
  }
  const sky = d => {
    const y = d[1];
    if (y < 0) return [0.23, 0.225, 0.21];
    const t = Math.min(1, y * 1.6);
    return [0.72 - 0.42 * t, 0.8 - 0.34 * t, 0.88 - 0.16 * t];
  };
  const shade = (p, n) => {
    const [a, b, d] = toS(p[0] + n[0] * 0.05, p[1] + n[1] * 0.05, p[2] + n[2] * 0.05);
    let s = 0;
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const x = (a - 0.5 + i) | 0,
        y = (b - 0.5 + j) | 0;
      if (x < 0 || y < 0 || x >= R || y >= R || S[y * R + x] < d + 0.03) s += 0.25;
    }
    return s;
  };
  const img = new Uint8Array(W * H * 3),
    big = new Float32Array(w * h * 3);
  let back = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = y * w + x,
        d = norm([0, 1, 2].map(j => f[j] + (r[j] * (x + 0.5 - w / 2)) / k + (u[j] * (h / 2 - y - 0.5)) / k));
      let c = sky(d);
      const g = d[1] < -1e-4 && cam.eye[1] > 0 ? -cam.eye[1] / d[1] : 1e9; // the ground
      if (zb[o] > 0 && 1 / zb[o] < g * (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) + 0.01) {
        const i = o * 3,
          p = [pos[i], pos[i + 1], pos[i + 2]],
          m = kind[o] - 1;
        if (kind[o] === 255) {
          back++;
          c = [1, 0, 0.8];
        } else {
          const n = norm([nor[i], nor[i + 1], nor[i + 2]]),
            v = d.map(q => -q),
            nv = Math.max(0, n[0] * v[0] + n[1] * v[1] + n[2] * v[2]),
            rf = n.map((q, j) => 2 * nv * q - v[j]),
            nl = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]) * shade(p, n),
            gloss = GLOSS.has(m),
            met = m === M.CHROME,
            env = sky(rf),
            fr = met ? 0.8 : gloss ? 0.04 + 0.85 * (1 - nv) ** 5 : 0.01,
            sp = (gloss || met) && nl > 0 ? Math.max(0, rf[0] * sun[0] + rf[1] * sun[1] + rf[2] * sun[2]) ** 300 * 3 : 0,
            occ = n[1] < 0 ? 0.55 + 0.45 * Math.min(1, p[1] / 3) : 1;
          c = [0, 1, 2].map(
            j =>
              col[i + j] * (met ? 0.15 : m === M.PAINT ? 2 : 1.35) * ((0.33 + 0.2 * n[1] + [0, 0.01, 0.03][j]) * occ + 0.95 * nl) +
              env[j] * fr * (met ? col[i + j] * 1.5 : 1) +
              sp,
          );
        }
      } else if (g < 400) {
        const p = [cam.eye[0] + d[0] * g, 0, cam.eye[2] + d[2] * g],
          s = 0.42 + 0.9 * sun[1] * shade(p, [0, 1, 0]),
          q = 0.19 + 0.012 * Math.sin(p[0] * 7.1) * Math.sin(p[2] * 6.3);
        c = [q * s, q * s, q * 0.97 * s];
      }
      big[o * 3] = c[0];
      big[o * 3 + 1] = c[1];
      big[o * 3 + 2] = c[2];
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let j = 0; j < 3; j++) {
        let s = 0;
        for (let a = 0; a < ss; a++) for (let b = 0; b < ss; b++) s += Math.min(1, Math.max(0, big[((y * ss + a) * w + x * ss + b) * 3 + j])) ** (1 / 2.2);
        img[(y * W + x) * 3 + j] = (255 * s) / ss / ss;
      }
  return { w: W, h: H, img, back: (100 * back) / (w * h) };
}

const limits = m => {
  const a = [1e9, 1e9, 1e9],
    b = [-1e9, -1e9, -1e9];
  for (let k = 0; k < m.v.length; k += 14)
    for (let j = 0; j < 3; j++) {
      a[j] = Math.min(a[j], m.v[k + j]);
      b[j] = Math.max(b[j], m.v[k + j]);
    }
  return [a, b];
};
if (process.argv[1]?.endsWith('aircraft/draw.mjs')) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--')),
    opt = n => process.argv.find(a => a.startsWith(`--${n}=`))?.split('=')[1];
  if (opt('stands')) {
    const { scene } = await import('./scene.mjs'),
      [x, z, turn, up = 1.4, angle = 60] = opt('stands').split(',').map(Number),
      { list, ground } = await scene([x, z], +(opt('reach') ?? 400)),
      a = (turn * Math.PI) / 180,
      g = ground([x, z]),
      eye = [x, up, z],
      tilt = +(opt('tilt') ?? 0),
      to = [x + Math.sin(a) * 40, up - Math.tan((tilt * Math.PI) / 180) * 40, z - Math.cos(a) * 40];
    const r = draw(
      list.map(l => ({ ...l, y: l.y - g })),
      { eye, to, angle, sun: [-0.5, 0.45, 0.45] },
      1600,
      900,
      { box: +(opt('box') ?? 60) },
    );
    writeFileSync(args[0], png(r));
    console.log(
      args[0],
      list.length,
      'things',
      list.reduce((s, l) => s + l.m.i.length / 3, 0),
      'triangles, seen from behind',
      r.back.toFixed(3),
      '%',
    );
  } else {
    const { distant, models, SPECS } = await import('./index.mjs'),
      [id, out, view = 'front34'] = args,
      q = +(opt('lod') ?? 0),
      list = models(id),
      m = q === 3 ? distant(id) : list[q],
      S = SPECS[id] ?? {},
      [lo, hi] = limits(m),
      size = hi.map((v, j) => v - lo[j]);
    let bad = 0;
    for (const l of list) {
      if (!l.v.every(Number.isFinite)) bad++;
      if (!l.i.every(i => i >= 0 && i < l.n)) bad++;
    }
    console.log(
      id,
      S.name ?? '',
      'triangles',
      list.map(l => l.i.length / 3).join(' '),
      'corners',
      list.map(l => l.n).join(' '),
      bad ? 'BROKEN NUMBERS' : '',
    );
    console.log('size', size.map(v => v.toFixed(2)).join(' x '), 'lowest', lo[1].toFixed(3), S.L ? `should be ${S.span} x ${S.height} x ${S.L}` : '');
    const L = Math.max(size[2], size[0], 1.2) * (S.L ? 1 : 1.3),
      mid = [0, (hi[1] + lo[1]) * 0.42, (lo[2] + hi[2]) / 2],
      V = {
        front34: [38, 9, L * 1.15, ...mid, 45],
        rear34: [142, 12, L * 1.15, ...mid, 45],
        side: [90, 1, L * 4, ...mid, 15],
        front: [0, 1, L * 4, ...mid, 14],
        rear: [180, 1, L * 4, ...mid, 14],
        top: [90, 89, L * 4, ...mid, 15],
        low: [25, -2, L * 0.7, mid[0], 2.4, mid[2], 60],
      },
      [turn, tilt, dist, x, y, z, angle = 40] = V[view] ?? view.split(',').map(Number),
      a = (turn * Math.PI) / 180,
      e = (tilt * Math.PI) / 180,
      eye = [x + Math.sin(a) * Math.cos(e) * dist, Math.max(0.3, y + Math.sin(e) * dist), z + Math.cos(a) * Math.cos(e) * dist];
    const r = draw([{ m }], { eye, to: [x, y, z], angle, focus: mid, sun: view === 'side' ? [0.6, 0.62, 0.35] : undefined }, 1600, 900, { box: L * 0.62 });
    writeFileSync(out, png(r));
    console.log(out, 'seen from behind', r.back.toFixed(3), '%');
  }
}
