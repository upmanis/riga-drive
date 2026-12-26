// Small mesh toolkit. Vertex = pos f32x3, normal snorm8x4, uv f32x2, colour unorm8x4 (a = material id), ext unorm8x4. 32 bytes.
import earcut from 'earcut';
export const M = { PLASTER:0, BRICK:1, STONE:2, ROOF_METAL:3, ROOF_TILE:4, ROOF_FLAT:5, METAL:6, WINDOW:7, GOLD:8, GRANITE:9, BARK:10, GROUND:11, LAMP:12, PAINT:13, RUBBER:14, CARGLASS:15, WATER:16, MARKING:17, RAIL:18, TWIG:19, HEDGE:20, WOOD:21, COPPER:22, KERB:23, CHROME:25, HEADLIGHT:26, TAILLIGHT:27, MODERN:28, SIGN:29, RUST:30, GLASS:31, SIGNTEX:32, TGLASS:34, TLAMP:35, SIGNAL:37, FAR:38, FARWALL:39, HAND:40 /* of a clock that shows the time of the game, see turned() in model.wgsl; 36 is people */ };
export class Mesh {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 14; }
  vert(p, n, uv, c, m, e = [0, 0, 0, 0]) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], c[0], c[1], c[2], m, e[0], e[1]); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  // corners counter-clockwise seen from outside
  quad(a, b, c, d, uvs, col, m, e, nrm) {
    const n = nrm || norm(cross(sub(b, a), sub(d, a))); const s = this.n;
    [a, b, c, d].forEach((p, k) => this.vert(p, n, uvs ? uvs[k] : [0, 0], col, m, e));
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // o = min corner, s = size; faces string picks which sides to emit
  box(o, s, col, m, e, faces = 'xXyYzZ') {
    const [x, y, z] = o, [X, Y, Z] = [o[0] + s[0], o[1] + s[1], o[2] + s[2]];
    const uv = (a, b) => [[0, 0], [a, 0], [a, b], [0, b]];
    if (faces.includes('Z')) this.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], uv(s[0], s[1]), col, m, e);
    if (faces.includes('z')) this.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], uv(s[0], s[1]), col, m, e);
    if (faces.includes('X')) this.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], uv(s[2], s[1]), col, m, e);
    if (faces.includes('x')) this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], uv(s[2], s[1]), col, m, e);
    if (faces.includes('Y')) this.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], uv(s[0], s[2]), col, m, e);
    if (faces.includes('y')) this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], uv(s[0], s[2]), col, m, e);
  }
  // surface of revolution around y; profile = [[radius, y], ...] bottom to top
  lathe(c, prof, seg, col, m, e, sx = 1, sz = 1) {
    let acc = 0;
    for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1]; const len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-5) continue;
      const ny = (r0 - r1) / len, nr = (y1 - y0) / len, s = this.n;
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * Math.PI * 2, x = Math.cos(a), z = -Math.sin(a), n = norm([x * nr / sx, ny, z * nr / sz]);
        this.vert([c[0] + x * r0 * sx, c[1] + y0, c[2] + z * r0 * sz], n, [j / seg * 6.28 * Math.max(r0, r1), acc], col, m, e);
        this.vert([c[0] + x * r1 * sx, c[1] + y1, c[2] + z * r1 * sz], n, [j / seg * 6.28 * Math.max(r0, r1), acc + len], col, m, e);
      }
      for (let j = 0; j < seg; j++) { const a = s + j * 2; this.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
      acc += len;
    }
  }
  // tapered tube between two points
  tube(a, b, ra, rb, seg, col, m, e, v0 = 0) {
    const d = norm(sub(b, a)), u = norm(cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), w = cross(d, u), L = len(sub(b, a)), s = this.n;
    for (let j = 0; j <= seg; j++) {
      const t = j / seg * Math.PI * 2, n = add(mul(u, Math.cos(t)), mul(w, Math.sin(t)));
      this.vert(add(a, mul(n, ra)), n, [j / seg * 6.28 * ra, v0], col, m, e); this.vert(add(b, mul(n, rb)), n, [j / seg * 6.28 * ra, v0 + L], col, m, e);
    }
    for (let j = 0; j < seg; j++) { const k = s + j * 2; this.i.push(k, k + 2, k + 3, k, k + 3, k + 1); }
  }
  polygon(rings, y, col, m, e, uvf = p => p) { // horizontal, facing up; rings in xz
    const flat = [], holes = []; rings.forEach((r, k) => { if (k) holes.push(flat.length / 2); r.forEach(p => flat.push(p[0], p[1])); });
    const t = earcut(flat, holes), s = this.n, hy = typeof y === 'function' ? y : () => y;
    for (let k = 0; k < flat.length; k += 2) this.vert([flat[k], hy(flat[k], flat[k + 1]), flat[k + 1]], [0, 1, 0], uvf([flat[k], flat[k + 1]]), col, m, e);
    for (let k = 0; k < t.length; k += 3) {
      const [a, b, c] = [t[k], t[k + 1], t[k + 2]], X = q => flat[q * 2], Z = q => flat[q * 2 + 1];
      const up = (Z(b) - Z(a)) * (X(c) - X(a)) - (X(b) - X(a)) * (Z(c) - Z(a)) > 0;
      up ? this.i.push(s + a, s + b, s + c) : this.i.push(s + a, s + c, s + b);
    }
  }
}
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const hex = h => [1, 3, 5].map(k => Math.pow(parseInt(h.slice(k, k + 2), 16) / 255, 2.2));
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// signed area in xz; positive = clockwise seen from above in x-right z-down screen terms
export const area = r => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const inPoly = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
// inward offset of a positively oriented ring; null when it collapses or self-intersects
export function inset(r, d) {
  const n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i + n - 1) % n], q = r[i], s = r[(i + 1) % n];
    const e0 = nrm2([q[0] - p[0], q[1] - p[1]]), e1 = nrm2([s[0] - q[0], s[1] - q[1]]);
    const n0 = [-e0[1], e0[0]], n1 = [-e1[1], e1[0]], b = [n0[0] + n1[0], n0[1] + n1[1]], dd = b[0] * n1[0] + b[1] * n1[1];
    if (dd < .25) return null;
    out.push([q[0] + b[0] / dd * d, q[1] + b[1] / dd * d]);
  }
  for (let i = 0; i < n; i++) { // every edge must keep its direction
    const j = (i + 1) % n; if ((out[j][0] - out[i][0]) * (r[j][0] - r[i][0]) + (out[j][1] - out[i][1]) * (r[j][1] - r[i][1]) <= 0) return null;
  }
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1) && segX(out[i], out[(i + 1) % n], out[j], out[(j + 1) % n])) return null;
  return out;
}
const nrm2 = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const o2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segX = (a, b, c, d) => o2(a, b, c) * o2(a, b, d) < 0 && o2(c, d, a) * o2(c, d, b) < 0;
/** corners in the 32 bytes each that the game reads */
export const packV = m => { const n = m.n, ab = new ArrayBuffer(n * 32), f = new Float32Array(ab), i8 = new Int8Array(ab), u8 = new Uint8Array(ab), c = v => Math.max(0, Math.min(255, Math.round(v * 255))); for (let k = 0; k < n; k++) { const s = k * 14, v = m.v, o = k * 8, b = k * 32; f[o] = v[s]; f[o + 1] = v[s + 1]; f[o + 2] = v[s + 2]; for (let j = 0; j < 3; j++) i8[b + 12 + j] = Math.round(Math.max(-1, Math.min(1, v[s + 3 + j])) * 127); f[o + 4] = v[s + 6]; f[o + 5] = v[s + 7]; for (let j = 0; j < 3; j++) u8[b + 24 + j] = c(v[s + 8 + j]); u8[b + 27] = v[s + 11]; u8[b + 28] = c(v[s + 12]); u8[b + 29] = c(v[s + 13]); } return new Uint8Array(ab); };
