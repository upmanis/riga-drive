// The buildings of the edge of the city, which the styles of kit-styles.mjs do not know: detached houses, and halls of sheet metal such as warehouses,
// big shops,
// showrooms, hangars and greenhouses. A detached house (`villa`) is only a style for the building kit; the halls are built here, wall by wall.
// Wall coordinates as in face.mjs: u to the right seen from outside, v up, d outwards.
import { M, area, inPoly, mul } from './geom.mjs';
import { Face } from './face.mjs';

const { abs, floor, hypot, max, min, round } = Math;
const pick = (R, l) => l[(R() * l.length) | 0];
const between = (R, a, b) => a + R() * (b - a);
const C = l => l.split(' ').map(c => '#' + c);
const WIN = { shape: 'rect', w: 1.4, h: 1.35, pitch: 3, panes: [2, 1], surround: 'none', group: 1 };

/**
 * Surfaces for the walls, for MAT in detail.mjs: [material, extra, scale]. sheet: painted, ribs from top to bottom every 24 cm; cladding: smooth panels
 * 1.1 m high, laid one on the other.
 */
export const HALL_MAT = { sheet: [M.ROOF_METAL, [0, 1, 0, 0], 2.5], cladding: [M.RUST, [0, 1, 0, 0], 0.345] };

/** As STYLES in kit-styles.mjs. */
export const HALL_STYLES = {
  villa: R => ({
    fh: 2.8,
    gf: 3,
    wall: pick(R, C('d9cfb8 e2d9c4 cfc3a4 d8c9a0 c9c6bb d6c2a6 b9a58a c7b8a2')),
    material: 'plaster',
    base_material: 'plaster',
    windows: { ...WIN, w: between(R, 1.1, 1.6), h: between(R, 1.25, 1.45), pitch: between(R, 2.6, 3.4) },
    cornice: 'none',
    roof: { shape: 'gabled', material: pick(R, ['tile', 'metal', 'tile']), dormers: 0, chimneys: 1 },
    ground: 'windows',
    entrance: 'plain',
    ornament: 'none',
    frame: pick(R, C('e8e6df 5a4030 e2ded4 6b4a33')),
  }),
  hall: R => ({
    fh: 3.6,
    gf: 4,
    wall: pick(R, C('c9ccca b4b8b8 d4d3cc a7adb0 8f979b')),
    trim: pick(R, C('4a5257 2f4a72 6d3a34 3f5a4a 5a5f62')),
    material: pick(R, ['sheet', 'cladding']),
    base_material: 'concrete',
    windows: { ...WIN },
    cornice: 'none',
    roof: { shape: 'flat', material: 'bitumen', dormers: 0, chimneys: 0 },
    ground: 'gates',
    entrance: 'plain',
    ornament: 'none',
    frame: '#3a3f42',
  }),
  hangar: R => ({
    fh: 4,
    gf: 4,
    wall: pick(R, C('c4c9cb b2babd d2d4d0')),
    trim: pick(R, C('4a5c6b 5a6266 2f4a72')),
    material: 'sheet',
    base_material: 'concrete',
    windows: { ...WIN },
    cornice: 'none',
    roof: { shape: 'gabled', material: 'metal', dormers: 0, chimneys: 0 },
    ground: 'gates',
    entrance: 'plain',
    ornament: 'none',
    frame: '#3a3f42',
  }),
  greenhouse: () => ({
    fh: 2.4,
    gf: 2.4,
    wall: '#b9c4bf',
    trim: '#d8dbd6',
    material: 'plaster',
    base_material: 'concrete',
    windows: { ...WIN },
    cornice: 'none',
    roof: { shape: 'gabled', material: 'metal', dormers: 0, chimneys: 0 },
    ground: 'blank',
    entrance: 'plain',
    ornament: 'none',
    frame: '#d8dbd6',
  }),
};
/** the styles that are built here and not by the kit */
export const HALLS = new Set(['hall', 'hangar', 'greenhouse']);

const DARK = [0.05, 0.052, 0.055];
const CONCRETE = [0.36, 0.355, 0.34];
const FLASH = [0.33, 0.34, 0.35];
/** how far apart two directions are, in degrees */
const turned = (a, b) => abs(((a - b + 540) % 360) - 180);

/** One wall that is being drawn: it collects openings, and draws itself around them at the end. */
class Wall {
  constructor(kit, h, s) {
    Object.assign(this, { kit, h, s, f: s.f, u0: s.u0, u1: s.u1, L: s.u1 - s.u0, ops: [] });
  }
  /** height of the ground in front of the wall */
  gy(u) {
    const p = this.f.P(u, 0, 0.7);
    return max(this.kit.lo + 0.2, min(2.5, this.kit.groundH(p[0], p[2])));
  }
  /** nothing stands in front of a stretch of the wall, nor does an opening */
  free(u, w, v, gap = 0.3) {
    if (u - w / 2 < this.u0 + 0.25 || u + w / 2 > this.u1 - 0.25) return false;
    const open = [-0.5, 0, 0.5].every(k => {
      const p = this.f.P(u + k * w, 0, 0.95);
      const top = this.kit.probe(p[0], p[2], this.h.id);
      return top !== -1 && top < v + 0.3;
    });
    return open && !this.ops.some(o => abs(o.c - u) < (o.w + w) / 2 + gap && v < o.v + o.h + 0.2 && v + 3 > o.v);
  }
  /** a pane of glass in a frame, set back into the wall; kind: what is behind it, as M.GLASS has it: 0.5 a shop, 0 a room */
  glass(c, w, v, h, dp, cols, rows, kind, back) {
    const { f, kit } = this;
    const fr = this.h.S.cFrame;
    this.ops.push({ c, w, v, h, shape: 'rect', dp, back: back && DARK });
    const n = cols;
    for (let i = 0; i < n; i++) {
      const a = c - w / 2 + (w * i) / n;
      const b = a + w / n;
      const seed = abs(Math.sin(a * 12.9 + v * 7.7 + this.h.id)) % 1;
      f.quad(
        [a, v, -dp],
        [b, v, -dp],
        [b, v + h, -dp],
        [a, v + h, -dp],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        [min(1, w / n / 8), min(1, h / 8), kind],
        M.GLASS,
        [0, seed, 0, 0],
      );
    }
    const bar = (a, y, b, z) => f.box(a, y, b, z, -dp, -dp + 0.07, fr, M.METAL, undefined, 'lrtb');
    const t = 0.035;
    for (let i = 0; i <= n; i++) {
      const u = c - w / 2 + (w * i) / n;
      bar(max(c - w / 2, u - t), v, min(c + w / 2, u + t), v + h);
    }
    for (let i = 0; i <= rows; i++) {
      const y = v + (h * i) / rows;
      bar(c - w / 2, max(v, y - t), c + w / 2, min(v + h, y + t));
    }
    kit.n.windows += n;
  }
  /** a door that rolls or folds up, in sections; seal: the black cushion around a loading gate */
  gate(c, w, h, col, seal, plain) {
    const { f } = this;
    const y = this.gy(c);
    const dp = 0.14;
    const v = seal ? y + 0.9 : y;
    h = min(h, this.h.eave - 0.2 - v); // where the ground climbs behind the hall
    if (h < 1.7) return;
    this.ops.push({ c, w, v, h, shape: 'rect', dp });
    const k = 0.63; // sections of 60 cm
    f.quad(
      [c - w / 2, v, -dp],
      [c + w / 2, v, -dp],
      [c + w / 2, v + h, -dp],
      [c - w / 2, v + h, -dp],
      [
        [0, 0],
        [w * k, 0],
        [w * k, h * k],
        [0, h * k],
      ],
      col,
      M.RUST,
      [0, 1, 0, 0],
    );
    const s = 0.28;
    if (seal) {
      for (const [a, b, p, q] of [
        [c - w / 2 - s, v, c - w / 2, v + h + s],
        [c + w / 2, v, c + w / 2 + s, v + h + s],
        [c - w / 2, v + h, c + w / 2, v + h + s],
      ])
        f.box(a, b, p, q, 0, 0.42, DARK, M.RUBBER, undefined, 'lrtb');
      f.box(c - w / 2 - s, y - 0.6, c + w / 2 + s, v - 0.02, 0, 0.3, CONCRETE, M.PLASTER, undefined, 'lrt');
      for (const q of [-1, 1])
        f.box(c + q * (w / 2 + 0.05) - 0.12, y + 0.3, c + q * (w / 2 + 0.05) + 0.12, v - 0.05, 0.3, 0.42, DARK, M.RUBBER, undefined, 'lrtb');
    } else {
      for (const [a, b, p, q] of [
        [c - w / 2 - 0.12, v, c - w / 2, v + h + 0.12],
        [c + w / 2, v, c + w / 2 + 0.12, v + h + 0.12],
        [c - w / 2, v + h, c + w / 2, v + h + 0.12],
      ])
        f.box(a, b, p, q, 0, 0.05, FLASH, M.METAL, undefined, 'lrtb');
      if (!plain) f.box(c - 0.45, v + h * 0.52, c + 0.45, v + h * 0.52 + 0.35, -dp, -dp + 0.02, DARK, M.TGLASS, undefined, '');
    }
  }
  door(c, col) {
    const y = this.gy(c);
    const { f } = this;
    if (y + 2.3 > this.h.eave) return;
    this.ops.push({ c, w: 1, v: y, h: 2.15, shape: 'rect', dp: 0.12 });
    f.wall(c - 0.5, y, c + 0.5, y + 2.15, col, M.METAL, undefined, -0.12);
    f.box(c + 0.33, y + 0.95, c + 0.4, y + 1.1, -0.12, -0.06, [0.5, 0.5, 0.5], M.METAL, undefined, 'lrtb');
    f.box(c - 0.75, y + 2.45, c + 0.75, y + 2.53, 0, 0.8, FLASH, M.METAL, undefined, 'lrtb');
    this.anchor('door', c, 2, y);
  }
  anchor(kind, c, w, y, s) {
    const { kit, h, f } = this;
    const p = f.P(c, y, 0);
    kit.anchors.push({
      b: h.b,
      kind,
      x: p[0],
      y: p[1] + kit.base,
      z: p[2],
      n: [f.n[0], f.n[2]],
      yaw: Math.atan2(f.n[0], f.n[2]),
      w,
      gf: min(4.4, h.eave),
      s,
    });
  }
  /** a row of single windows on every floor */
  offices(a, b, floors, fh) {
    const W = this.h.S.windows;
    const n = max(1, floor((b - a) / max(2.2, W.pitch)));
    const w = min(W.w, (b - a) / n - 0.5);
    if (w < 0.5) return;
    for (let k = 0; k < floors; k++) {
      const v = k * fh + 1;
      const h = min(W.h, this.h.eave - v - 0.6);
      if (h < 0.5) break;
      for (let i = 0; i < n; i++) {
        const u = a + ((i + 0.5) * (b - a)) / n;
        if (this.free(u, w, v)) this.glass(u, w, v, h, 0.14, w > 1.1 ? 2 : 1, 1, 0);
      }
    }
  }
  /** the wall itself, its foot, its upper edge and the pipes */
  finish(main) {
    const { f, u0, u1, L, h, kit } = this;
    const { S, eave } = h;
    kit.wall(f, u0, u1, kit.lo, eave, main, this.ops, { col: FLASH, mat: M.METAL });
    // the concrete foot stops at gates and doors
    let x = u0;
    for (const o of [...this.ops.filter(o => o.v < 0.6).sort((p, q) => p.c - q.c), null]) {
      const e = o ? o.c - o.w / 2 - 0.13 : u1;
      if (e - x > 0.1) f.box(x, kit.lo, e, 0.4, 0, 0.035, CONCRETE, M.PLASTER, undefined, 't');
      if (o) x = o.c + o.w / 2 + 0.13;
    }
    if (S.cornice === 'band') f.box(u0, eave - h.band, u1, eave, 0, 0.05, S.cTrim, M.PLASTER, undefined, 'lrb');
    for (const [u, q] of [
      [u0, 1],
      [u1, -1],
    ])
      f.wall(min(u, u + q * 0.16), 0.4, max(u, u + q * 0.16), eave, S.cornice === 'band' ? S.cTrim : mul(S.cWall, 0.8), M.PLASTER, undefined, 0.056);
    f.box(u0, eave - 0.14, u1, eave + 0.02, 0, 0.09, FLASH, M.METAL, undefined, 'lrtb');
    if (L > 14 && !h.glassy) {
      const n = round(L / 22) + 1;
      for (let i = 0; i < n; i++) {
        const u = min(u1 - 0.35, max(u0 + 0.35, u0 + (L * (i + 0.5)) / n + 1.7));
        if (this.ops.some(o => abs(o.c - u) < o.w / 2 + 0.35)) continue;
        kit.mesh.tube(f.P(u, this.gy(u) + 0.1, 0.12), f.P(u, eave - 0.1, 0.12), 0.06, 0.06, 5, mul(FLASH, 0.8), M.METAL);
      }
    }
  }
}

/** The side of customers: tall glass under a closed upper wall, an entrance in the middle. */
function shopFront(w, R) {
  const { h, u0, u1, L } = w;
  const share = h.S.glazed ?? 0.75;
  const top = min(h.eave - 1.1, h.S.levels < 2 && share > 0.9 ? 6 : 4.2); // a showroom is glass nearly up to the roof
  if (top < 2.3 || L < 4) return;
  const len = max(3, (L - 1.2) * share);
  const from = (u0 + u1) / 2 - len / 2 + (R() - 0.5) * (L - 1.2 - len);
  const n = max(1, round(len / 6));
  const one = len / n;
  const door = n >> 1;
  for (let i = 0; i < n; i++) {
    const c = from + (i + 0.5) * one;
    const y = max(0.05, w.gy(c));
    if (!w.free(c, one - 0.2, y + 0.1, 0)) continue;
    w.glass(c, one - 0.18, i === door ? y : y + 0.25, top - y - (i === door ? 0 : 0.25), 0.2, max(1, round(one / 1.9)), top > 4.3 ? 3 : 2, 0.5);
    if (i === door) {
      w.f.box(c - 2.4, y + 2.75, c + 2.4, y + 2.95, 0, 1.7, h.S.cTrim, M.METAL, undefined, 'lrtb');
      w.anchor('door', c, one, y);
    } else w.anchor('shop', c, one, y, [1, 1]);
  }
}

/** The side of goods: gates in a row, a door for people beside them. */
function goods(w, R, dock) {
  const { h, u0, L } = w;
  const gh = min(dock ? 3 : 4.2, h.eave - 1.2);
  if (gh < 2 || L < 5) return;
  const gw = min(dock ? 2.8 : 3.6, L - 1.4);
  const n = max(1, min(14, floor((L - 1) / (dock ? between(R, 5.5, 8) : between(R, 9, 15)))));
  const col = R() < 0.6 ? [0.62, 0.63, 0.62] : mul(h.S.cTrim, 1.1);
  for (let i = 0; i < n; i++) {
    const c = u0 + (L * (i + 0.5)) / n;
    if (w.free(c, gw, 0.6)) w.gate(c, gw, gh, col, dock);
    if (i % 3 === 0 && w.free(c + gw / 2 + 1.5, 1, 0.5)) w.door(c + gw / 2 + 1.5, mul(col, 0.7));
  }
}

/** A row of garages: one gate beside the other. */
function boxes(w) {
  const n = floor((w.L - 0.6) / 3.2);
  const col = [0, 1, 2].map(k => mul(w.h.S.cTrim, 0.8 + k * 0.2));
  for (let i = 0; i < n; i++) {
    const c = w.u0 + (w.L * (i + 0.5)) / n;
    if (w.free(c, 2.5, 0.5)) w.gate(c, 2.5, min(2.15, w.h.eave - 0.35), col[(i * 7 + w.h.id) % 3], false, true);
  }
}

/** Doors of a hangar over nearly the whole side: leaves that slide past each other, with a strip of windows. */
function hangarDoors(w) {
  const { h, f, u0, u1, L } = w;
  const dw = L - min(5, L * 0.12);
  const dh = min(h.eave - 0.9, 17);
  if (dw < 6 || dh < 3) return;
  const c = (u0 + u1) / 2;
  const y = w.gy(c);
  if (!w.free(c, dw, y + 0.3)) return;
  const n = max(2, round(dw / 7));
  w.ops.push({ c, w: dw, v: y, h: dh, shape: 'rect', dp: 0.6 });
  const col = mul(h.S.cWall, 0.92);
  for (let i = 0; i < n; i++) {
    const a = c - dw / 2 + (dw * i) / n;
    const b = a + dw / n;
    const d = i % 2 ? -0.42 : -0.18;
    const k = 1.1;
    f.quad(
      [a, y, d],
      [b, y, d],
      [b, y + dh, d],
      [a, y + dh, d],
      [
        [a * k, 0],
        [b * k, 0],
        [b * k, dh * k],
        [a * k, dh * k],
      ],
      col,
      M.ROOF_METAL,
      [0, 1, 0, 0],
    );
    for (const [e, g] of [
      [a, a + 0.14],
      [b - 0.14, b],
    ])
      f.box(e, y, g, y + dh, d, d + 0.06, mul(col, 0.7), M.METAL, undefined, 'lr');
    f.box(a, y + dh * 0.5, b, y + dh * 0.5 + 0.16, d, d + 0.05, mul(col, 0.7), M.METAL, undefined, 'tb');
    const p = min(1.3, dh * 0.12);
    f.wall(a + 0.5, y + dh * 0.62, b - 0.5, y + dh * 0.62 + p, DARK, M.TGLASS, undefined, d + 0.02);
  }
  f.box(c - dw / 2 - 0.3, y + dh, c + dw / 2 + 0.3, y + dh + 0.35, 0, 0.25, FLASH, M.METAL, undefined, 'lrtb');
}

/** Two slopes over an outline with four corners, the ridge along its longer sides. */
function ridge(kit, r, eave, rise, S, main, slope) {
  const m = kit.mesh;
  const L = i => hypot(r[(i + 1) % 4][0] - r[i][0], r[(i + 1) % 4][1] - r[i][1]);
  const deg = i => (Math.atan2(r[i][0] - r[(i + 1) % 4][0], r[(i + 1) % 4][1] - r[i][1]) * 180) / Math.PI;
  const to = i => {
    const d = turned(slope, deg(i));
    return min(d, 180 - d);
  };
  const k = (slope === undefined ? L(0) + L(2) >= L(1) + L(3) : to(0) < to(1)) ? 0 : 1; // sides k and k + 2 carry the slopes
  const p = i => r[(k + i) % 4];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const A = mid(p(1), p(2));
  const B = mid(p(3), p(0));
  const y = eave + 0.03;
  const top = y + rise;
  const mat = S.roof.material === 'bitumen' ? M.ROOF_FLAT : S.roof.material === 'tile' ? M.ROOF_TILE : M.ROOF_METAL;
  for (const [a, b, c, d] of [
    [p(0), p(1), A, B],
    [p(2), p(3), B, A],
  ]) {
    const len = hypot(b[0] - a[0], b[1] - a[1]);
    const up = hypot(rise, hypot(a[0] - d[0], a[1] - d[1]));
    m.quad(
      [b[0], y, b[1]],
      [a[0], y, a[1]],
      [d[0], top, d[1]],
      [c[0], top, c[1]],
      [
        [len, 0],
        [0, 0],
        [0, up],
        [len, up],
      ],
      S.cRoof,
      mat,
    );
  }
  for (const [a, b, c] of [
    [p(1), p(2), A],
    [p(3), p(0), B],
  ]) {
    const f = new Face(m, b, a, 0);
    kit.tri(f, [0, eave, 0], [f.L, eave, 0], [hypot(c[0] - b[0], c[1] - b[1]), top, 0], main);
  }
}

/** Domes of light in rows on a large flat roof, and the boxes of the ventilation. */
function onRoof(kit, r, eave, R, A) {
  const [a, b] = r
    .map((p, i) => [p, r[(i + 1) % r.length]])
    .sort((p, q) => hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]))[0];
  const l = hypot(b[0] - a[0], b[1] - a[1]);
  const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const n = [-e[1], e[0]];
  const y = eave + 0.05;
  const step = max(12, Math.sqrt(A / 40));
  const at = (u, v) => [a[0] + e[0] * u + n[0] * v, a[1] + e[1] * u + n[1] * v];
  const box = (u, v, w, d, h, col, mat) => {
    const q = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ].map(([i, j]) => at(u + i, v + j));
    if (!q.every(p => inPoly(r, ...p))) return;
    for (let i = 0; i < 4; i++) new Face(kit.mesh, q[(i + 1) % 4], q[i], 0).wall(0, y, i % 2 ? d : w, y + h, col, mat);
    kit.mesh.polygon([q], y + h, col, mat);
  };
  for (let u = step / 2; u < l; u += step) {
    for (let v = step / 2; v < 400; v += step) {
      if (!inPoly(r, ...at(u, v))) continue;
      if (R() < 0.14) box(u, v, 2.4, 1.8, 1.5, [0.55, 0.56, 0.56], M.METAL);
      else box(u, v, 2.6, 1.4, 0.35, [0.7, 0.72, 0.72], M.METAL);
    }
  }
}

/** Panes in thin frames, whitened by the sun, over a low wall. */
function greenhouse(kit, h, runs) {
  const { S, eave } = h;
  const white = mul(S.cTrim, 0.9);
  const pane = mul(S.cWall, 1);
  for (const s of runs) {
    const { f, u0, u1 } = s;
    const L = u1 - u0;
    f.wall(u0, kit.lo, u1, 0.35, CONCRETE, M.PLASTER);
    f.wall(u0, 0.35, u1, eave, pane, M.METAL);
    const n = max(1, round(L / 1.1));
    for (let i = 0; i <= n; i++)
      f.box(max(u0, u0 + (L * i) / n - 0.025), 0.35, min(u1, u0 + (L * i) / n + 0.025), eave, 0, 0.03, white, M.METAL, undefined, '');
    f.box(u0, eave - 0.06, u1, eave + 0.02, 0, 0.04, white, M.METAL, undefined, 'tb');
  }
}

/** One hall: a piece of the outline with one height. */
function piece(kit, o, h) {
  const { S, R, front } = o;
  const { r, holes, eave, id } = h;
  const main = kit.surface(h.S.material, h.S.cWall);
  const runs = kit.runs(r, id, 0, eave).concat(holes.flatMap(q => kit.runs(q, id, 0, eave)));
  for (const s of runs) s.f.L = s.L;
  if (S.style === 'greenhouse')
    greenhouse(
      kit,
      h,
      runs.filter(s => s.cls !== 'party'),
    );
  else {
    const open = runs.filter(s => s.cls === 'street' || s.cls === 'yard');
    const deg = s => ((Math.atan2(s.f.n[2], s.f.n[0]) * 180) / Math.PI + 360) % 360;
    const long = open.filter(s => s.u1 - s.u0 > 3).sort((a, b) => b.u1 - b.u0 - a.u1 + a.u0);
    const face = front === undefined ? (long.find(s => s.cls === 'street') ?? long[0]) && deg(long.find(s => s.cls === 'street') ?? long[0]) : front;
    const isFront = s => turned(deg(s), face) < 40;
    const doors = h.main ? long.filter(isFront)[0] : null;
    const back = long.filter(s => !isFront(s) && s.u1 - s.u0 > 9);
    const gates = S.ground === 'gates' || S.ground === 'shops' ? back[0] : null;
    for (const s of runs) {
      if (s.cls === 'party') continue;
      if (s.cls === 'fire') {
        kit.skin(s.f, s.u0, kit.lo, s.u1, eave, main);
        s.f.box(s.u0, eave - 0.14, s.u1, eave + 0.02, 0, 0.09, FLASH, M.METAL, undefined, 'lrtb');
        continue;
      }
      const w = new Wall(kit, h, s);
      if (w.L > 0.8) {
        if (s.cls === 'street') {
          const [p, q] = [s.u1, s.u0].map(u => s.f.P(u, 0, 0)).map(p => [p[0], p[2]]);
          kit.walls.push({ b: o.b, p, q, edge: s.p, n: [s.f.n[0], s.f.n[2]], L: w.L, yaw: Math.atan2(s.f.n[0], s.f.n[2]), gf: min(4.4, eave), eave });
        }
        if (S.style === 'hangar') {
          if (s === doors) hangarDoors(w);
          else if (w.L > 9) {
            if (s === back[0] && w.free(w.u0 + 2.2, 1, 0.5)) w.door(w.u0 + 2.2, mul(S.cTrim, 0.9));
            if (s === back[0] && S.levels > 1) w.offices(w.u0 + 4, w.u0 + w.L * 0.45, min(S.levels, 2), 3.4); // rooms along one side
          }
        } else if (o.b.tags.building === 'garages') boxes(w);
        else if (S.ground === 'shops' && isFront(s)) shopFront(w, R);
        else if (s === gates) goods(w, R, o.A > 5000 && eave > 5 && S.ground === 'gates');
        else if (S.ground === 'gates' && s === doors) {
          goods(w, R, o.A > 5000 && eave > 5);
        } else if (w.L > 12 && S.ground !== 'blank' && eave > 3.2) {
          if (w.free(w.u0 + w.L * 0.3, 1, 0.5)) w.door(w.u0 + w.L * 0.3, mul(S.cTrim, 0.9));
        }
        // offices beside or above it, or a strip of light under the roof
        if (S.style === 'hall' && isFront(s) && S.levels > 1 && o.b.tags.building !== 'garages' && w.L > 8)
          w.offices(w.u0 + 0.8, S.ground === 'gates' && w.L > 40 ? w.u0 + w.L * 0.3 : w.u1 - 0.8, min(6, S.levels), min(4, (eave - 0.8) / S.levels));
        else if (S.style === 'hall' && S.strip && w.L > 10 && eave > 5) {
          const n = max(1, round((w.L * 0.7) / 4.5));
          for (let i = 0; i < n; i++) {
            const c = w.u0 + w.L * 0.15 + ((i + 0.5) * w.L * 0.7) / n;
            if (w.free(c, 3.6, eave - 2.1)) w.glass(c, 3.6, eave - 2.1, 0.9, 0.12, 2, 1, 0.8);
          }
        }
      }
      w.finish(main);
    }
  }
  // ---- roof ----
  const A = abs(area(r));
  const rise = h.roof_m ?? 0;
  if (r.length === 4 && !holes.length && rise > 0.3 && h.shape !== 'flat' && h.shape !== 'skillion' && h.shape !== 'hipped')
    ridge(kit, r, eave, rise, S, main, h.slope);
  else {
    const Q = {
      ...S,
      eave,
      roof_m: h.shape === 'flat' ? 0 : h.roof_m,
      cWall: S.cornice === 'band' ? mul(S.cTrim, 1.1) : S.cWall,
      roof: { ...S.roof, shape: h.shape, slope: h.slope, chimneys: 0, dormers: 0 },
    };
    const c = { r, holes, S: Q, eave, R, T: S.cTrim, id, main, fire: main, b: o.b, part: 1, measured: 1 };
    kit.roof(c, runs);
    if (c.flat && A > 600) onRoof(kit, r, eave, R, A);
  }
  kit.shells.push({ r, y0: kit.base + kit.lo, y1: kit.base + eave, top: kit.base + eave + rise, wall: S.cWall, roof: S.cRoof, plain: 1 });
  kit.n.houses++;
}

/**
 * Builds a hall. o: the building as Kit.city has it, with its parts if its heights differ. front: the direction of its main side in degrees from +x
 * towards +z.
 */
export function buildHall(kit, o, rec = {}) {
  const { r, holes, S, R, b, id, A } = o;
  const q = { S, R, b, A, front: rec.front };
  S.glazed = S.windows.glazed;
  S.strip = S.windows.shape === 'ribbon';
  const band = S.eave > 6 ? between(R, 1, 1.6) : 0.6;
  for (const l of [r, ...holes]) l.forEach((p, i) => kit.addSeg(p, l[(i + 1) % l.length]));
  const parts = o.solid ? o.parts.filter(p => p.mn < 1) : [];
  if (parts.length < 2) {
    piece(kit, q, { r, holes, eave: S.eave, roof_m: S.roof_m, shape: S.roof_m === 0 ? 'flat' : S.roof.shape, slope: S.roof.slope, id, S, b, band, main: 1 });
    return;
  }
  parts.forEach((p, k) => {
    const inner = (p.p.rings.slice(1) ?? []).filter(h => h.length > 2);
    piece(kit, q, {
      r: p.r,
      holes: inner,
      eave: p.ph,
      roof_m: p.rh,
      shape: p.rh < 0.3 ? 'flat' : (p.p.shape ?? 'flat'),
      slope: p.p.slope,
      id: p.pid,
      S,
      b,
      band,
      main: !k,
    });
  });
}
