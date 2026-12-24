import { clamp, cross, dot, mix, norm } from './math';
/** The people of the city: one skeleton for walking and for falling, and their bodies as meshes. All are adults. Metres; a person looks towards +z, their left is +x. */
export const HEAD = 0, SHL = 1, SHR = 2, ELL = 3, ELR = 4, HAL = 5, HAR = 6, HIL = 7, HIR = 8, KNL = 9, KNR = 10, ANL = 11, ANR = 12, UMB = 13, TOP = 14;
export const JOINTS = 15, BONES = 15 /* the last two: umbrella and telephone */, VARIANTS = 10, LODS = 3;
const rest = (woman: boolean) => { const s = woman ? .16 : .185, h = woman ? .1 : .095; return new Float32Array([0, 1.62, .02, s, 1.43, 0, -s, 1.43, 0, s + .045, 1.14, -.01, -s - .045, 1.14, -.01, s + .065, .89, .03, -s - .065, .89, .03, h, .93, 0, -h, .93, 0, h + .003, .5, .01, -h - .003, .5, .01, h + .005, .085, -.015, -h - .005, .085, -.015, 0, 1, .4, 0, 1.75, .4]); };
export const REST = Array.from({ length: VARIANTS }, (_, k) => rest(k > 4));
const L1 = .43, L2 = .416; // thigh and shin

// ---------- joints to bones ----------
const F = new Float32Array(BONES * 12), A = [0, 0, 0], B = [0, 0, 0];
/** Writes one frame: x, y, z axes and origin. y points along `up`, x is as close to `side` as it can be. */
function frame(o: Float32Array, k: number, ux: number, uy: number, uz: number, sx: number, sy: number, sz: number, px: number, py: number, pz: number) {
  let l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; let d = ux * sx + uy * sy + uz * sz; sx -= ux * d; sy -= uy * d; sz -= uz * d; l = Math.hypot(sx, sy, sz);
  if (l < 1e-4) { sx = uy; sy = -ux; sz = 0; d = ux * sx + uy * sy; l = Math.hypot(sx, sy) || 1; } sx /= l; sy /= l; sz /= l;
  k *= 12; o[k] = sx; o[k + 1] = sy; o[k + 2] = sz; o[k + 3] = ux; o[k + 4] = uy; o[k + 5] = uz; o[k + 6] = sy * uz - sz * uy; o[k + 7] = sz * ux - sx * uz; o[k + 8] = sx * uy - sy * ux; o[k + 9] = px; o[k + 10] = py; o[k + 11] = pz;
}
/** `foot`: directions of both feet; without them they hang from the shins. */
function frames(J: Float32Array, o: Float32Array, foot?: Float32Array, turn = 0, phone = false) {
  const j = (a: number, k: number) => J[a * 3 + k], mid = (a: number, b: number, t: number[]) => { for (let k = 0; k < 3; k++) t[k] = (j(a, k) + j(b, k)) / 2; }; mid(SHL, SHR, A); mid(HIL, HIR, B); const ux = A[0] - B[0], uy = A[1] - B[1], uz = A[2] - B[2];
  const hx = j(HIL, 0) - j(HIR, 0), hy = j(HIL, 1) - j(HIR, 1), hz = j(HIL, 2) - j(HIR, 2), cx = j(SHL, 0) - j(SHR, 0), cy = j(SHL, 1) - j(SHR, 1), cz = j(SHL, 2) - j(SHR, 2);
  frame(o, 0, ux, uy, uz, hx, hy, hz, B[0], B[1], B[2]); frame(o, 1, ux, uy, uz, cx, cy, cz, A[0], A[1], A[2]); const tc = Math.cos(turn), ts = Math.sin(turn); frame(o, 2, j(HEAD, 0) - A[0], j(HEAD, 1) - A[1], j(HEAD, 2) - A[2], cx * tc - o[18] * ts * .35, cy * tc - o[19] * ts * .35, cz * tc - o[20] * ts * .35 /* the head turns; shoulders are about .35 m apart */, j(HEAD, 0), j(HEAD, 1), j(HEAD, 2));
  const limb = (k: number, a: number, b: number, from: number) => { const f = from * 12; frame(o, k, j(a, 0) - j(b, 0), j(a, 1) - j(b, 1), j(a, 2) - j(b, 2), o[f], o[f + 1], o[f + 2], j(a, 0), j(a, 1), j(a, 2)); };
  limb(3, SHL, ELL, 1); limb(4, SHR, ELR, 1); limb(5, ELL, HAL, 1); limb(6, ELR, HAR, 1); if (phone) frame(o, 6, o[75], o[76], o[77], o[12] * .35 + o[15] - o[18] * .5, o[13] * .35 + o[16] - o[19] * .5, o[14] * .35 + o[17] - o[20] * .5, o[81], o[82], o[83]); /* palm up */ limb(7, HIL, KNL, 0); limb(8, HIR, KNR, 0); limb(9, KNL, ANL, 0); limb(10, KNR, ANR, 0);
  for (const s of [0, 1]) { const f = (9 + s) * 12, a = (ANL + s) * 3; let zx = o[f + 6] - o[f + 3] * .45, zy = o[f + 7] - o[f + 4] * .45, zz = o[f + 8] - o[f + 5] * .45; if (foot) { zx = foot[s * 3]; zy = foot[s * 3 + 1]; zz = foot[s * 3 + 2]; } const sx = o[f], sy = o[f + 1], sz = o[f + 2]; frame(o, 11 + s, zy * sz - zz * sy, zz * sx - zx * sz, zx * sy - zy * sx, sx, sy, sz, J[a], J[a + 1], J[a + 2]); }
  frame(o, 13, j(TOP, 0) - j(UMB, 0), j(TOP, 1) - j(UMB, 1), j(TOP, 2) - j(UMB, 2), 1, 0, 0, j(UMB, 0), j(UMB, 1), j(UMB, 2)); o.copyWithin(14 * 12, 6 * 12, 7 * 12);
}
const flat = new Float32Array([0, 0, 1, 0, 0, 1]), RF = REST.map(r => { const o = new Float32Array(BONES * 12); frames(r, o, flat); return o; });
/** What the mesh needs to know about its person. `girth`: how stout, 1 = as modelled; `turn`: where the head looks, to their left. */
export interface Build { variant: number; scale: number; umbrella: boolean; phone: boolean; girth: number; turn: number }
/** Bone matrices (three rows each) that carry the mesh of this person from its rest pose to the joints J. */
export function bones(g: Build, J: Float32Array, out: Float32Array, at: number, foot?: Float32Array) {
  frames(J, F, foot, g.turn, g.phone); const R = RF[g.variant]; for (let b = 0; b < BONES; b++) { const f = b * 12, o = at + f, s = b === 13 && !g.umbrella || b === 14 && !g.phone ? 0 : g.scale, G = b < 2 ? g.girth : b === 3 || b === 4 || b > 6 && b < 11 ? 1 + (g.girth - 1) * .5 : 1, D = b < 2 ? 1 + (g.girth - 1) * 1.5 : G; for (let r = 0; r < 3; r++) { let t = F[f + 9 + r]; for (let c = 0; c < 3; c++) { const m = (F[f + r] * R[f + c] * G + F[f + 3 + r] * R[f + 3 + c] + F[f + 6 + r] * R[f + 6 + c] * D) * s; out[o + r * 4 + c] = m; t -= m * R[f + 9 + c]; } out[o + r * 4 + 3] = t; } }
}

// ---------- walking ----------
export interface Gait extends Build { x: number; y: number; z: number; yaw: number; v: number; phase: number; time: number; crouch: number; limp: number; /** hands in the pockets */ pockets: boolean }
/** metres covered by a left and a right step */
export const stride = (v: number, scale: number) => (.75 + .47 * v) * scale;
const T0 = Math.PI * 2, P = new Float32Array(JOINTS * 3), ease = (t: number) => t * t * (3 - 2 * t);
export function pose(g: Gait, J: Float32Array, foot: Float32Array) {
  const R = REST[g.variant], v = g.v / g.scale, run = ease(clamp((v - 1.9) / 1.4, 0, 1)), go = clamp(v / .6, 0, 1), T = Math.PI * 2, c = g.crouch, set = (k: number, x: number, y: number, z: number) => { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; };
  const still = 1 - go, rest = Math.sin(g.time * .23 + g.scale * 90), lean1 = Math.sign(rest) * Math.min(1, Math.abs(rest) * 2.5) /* standing, the weight goes from one leg to the other */, over = Math.cos((g.phase - .31) * T0) /* 1 when the left foot carries */, sway = (Math.sin(g.time * .9) * .006 + lean1 * .028) * still + over * .016 * go * (1 - run * .6), drop = over * .009 * go + lean1 * .011 * still, half = (.75 + .47 * v) * mix(.62, .36, run) / 2 * go, stance = mix(.62, .36, run), mid = .915 - .05 * run * go - .47 * c + Math.cos(g.phase * T * 2 + .6) * mix(.014, .035, run) * go, twist = Math.cos(g.phase * T) * .1 * go;
  for (const s of [0, 1]) { const side = s ? -1 : 1, p = (g.phase + s * .5) % 1, hx = R[HIL * 3] * side + sway, hz = side * twist * .1 - .1 * c; const hipY = mid + side * drop; let fz = 0, fy = .085, pitch = 0;
    if (p < stance) { const t = p / stance, k = clamp((t - .6) / .4, 0, 1); fz = half * (1 - 2 * t); fy += .075 * k * k * go; pitch = (Math.max(0, 1 - t / .14) * .32 - .75 * k * k) * go; } else { const t = (p - stance) / (1 - stance); fz = half * (2 * ease(t) - 1); fy += (.075 * (1 - t) ** 2 + Math.sin(Math.PI * t) * mix(.035, .24 * (1.3 - t), run)) * go; pitch = mix(-.75, .32, t) * go; }
    const ax = (R[ANL * 3] + .02 * still + .07 * c - .02 * go) * side + sway * .1, az = fz - .015 + (s ? .16 : -.2) * c; let dy = fy - hipY, dz = az - hz; const dx = ax - hx, L = Math.hypot(dx, dy, dz), max = (L1 + L2) * .998; if (L > max) { dy *= max / L; dz *= max / L; } const l = Math.min(L, max), a = (L1 * L1 - L2 * L2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), q = Math.hypot(dy, dz) || 1; // the knee bends forwards
    set(HIL + s, hx, hipY, hz); set(KNL + s, hx + dx * a / l + side * .05 * c, hipY + dy * a / l + dz / q * h, hz + dz * a / l - dy / q * h); set(ANL + s, ax, hipY + dy, hz + dz); foot[s * 3] = side * .1; foot[s * 3 + 1] = Math.sin(pitch); foot[s * 3 + 2] = Math.cos(pitch); }
  const lean = .035 * go + .17 * run + c * .95, up = .5, sy = mid + Math.cos(lean) * up, sz = Math.sin(lean) * up - .1 * c;
  for (const s of [0, 1]) { const side = s ? -1 : 1, x = R[SHL * 3] * side + sway * .7, z = sz - side * twist * .28, y = sy - side * drop * .7; set(SHL + s, x, y, z); const swing = -Math.cos((g.phase + s * .5) * T) * mix(.42, .85, run) * go + lean * .4, flex = mix(mix(.12, .3, go), 1.65, run); const phone = s === 1 && (g.phone || g.umbrella) && run < .5 && c < .1;
    if (phone) { set(ELR, x - .03, y - .27, z + .07); if (g.umbrella) set(HAR, x + .02, y - .1, z + .24); else set(HAR, x + .1, y - .16, z + .29); } else if (g.pockets && run < .1 && c < .1) { const ex = x + side * .06, ez = z - .1 + swing * .04; set(ELL + s, ex, y - .265, ez); set(HAL + s, ex - side * .085, y - .49, ez + .08); /* the hand itself ends up inside the jacket */ } else { const a = swing + .05, b = a + flex, ex = x + side * (.045 + .03 * run), ey = y - .29 * Math.cos(a), ez = z + .29 * Math.sin(a); set(ELL + s, ex, ey, ez); set(HAL + s, ex + side * (.02 - .1 * run), ey - .255 * Math.cos(b), ez + .255 * Math.sin(b)); } }
  const look = g.phone && !g.umbrella && run < .5 ? .075 : .02 + run * .02; set(HEAD, sway * .5, sy + .19 * Math.cos(lean * .6) - look * .3, sz + .19 * Math.sin(lean * .6) + look); const h = HAR * 3; set(UMB, P[h], P[h + 1] - .02, P[h + 2] + .03); set(TOP, P[h] + .04, P[h + 1] + .73, P[h + 2] - .06);
  const C = Math.cos(g.yaw), S = Math.sin(g.yaw), roll = g.limp * Math.sin(g.phase * T) * .05 * go; for (let k = 0; k < JOINTS; k++) { const o = k * 3, x = (P[o] + P[o + 1] * roll) * g.scale, z = P[o + 2] * g.scale; J[o] = g.x + x * C + z * S; J[o + 1] = g.y + P[o + 1] * g.scale; J[o + 2] = g.z - x * S + z * C; } for (const s of [0, 3]) { const x = foot[s], z = foot[s + 2]; foot[s] = x * C + z * S; foot[s + 2] = -x * S + z * C; }
}

// ---------- bodies ----------
/** colour of a surface: chosen per person, or fixed */ export const SKIN = 0, HAIR = 1, UPPER = 2, LOWER = 3, SHOE = 4, EXTRA = 5, INNER = 6, SOLE = 7, SCREEN = 8;
/** what the shader draws on a jacket or coat (spare.x) */ const PLAIN = 0, ZIP = 1, BUTTONS = 2, SEAMS = 3;
type P3 = [number, number, number];
const sst = (a: number, b: number, x: number) => ease(clamp((x - a) / (b - a), 0, 1)), bell = (x: number, s: number) => Math.exp(-x * x / (s * s));
/** Smooth curve through the rows of a table whose first column rises. */
const curve = (t: number[][]) => (x: number) => { let k = 0; while (k < t.length - 2 && x > t[k + 1][0]) k++; const a = t[k], b = t[k + 1], h = b[0] - a[0], u = clamp((x - a[0]) / h, 0, 1), p = t[k - 1] ?? a, q = t[k + 2] ?? b;
  return a.slice(1).map((v, j) => { const w = b[j + 1], m = p === a ? w - v : (w - p[j + 1]) / (b[0] - p[0]) * h, n = q === b ? w - v : (q[j + 1] - v) / (q[0] - a[0]) * h; return v + u * (m + u * (3 * (w - v) - 2 * m - n + u * (2 * (v - w) + m + n))); }); };
/** one cross-section: centre, half width and depth, the two bones that move it and the share of the second, tint */
interface Ring { c: number[]; r: number[]; a: number; b?: number; w?: number; t?: number; pull?: (x: number, z: number) => [number, number] }
interface How { seg?: number; /** below 1 the section is more like a box */ square?: number; /** left open in front, by this angle to each side */ gap?: (y: number) => number; /** for the shader */ x?: number; y?: number; caps?: boolean }
interface Point { p: number[]; e: number[]; t: number }
class Shape {
  p: number[] = []; e: number[] = []; c: number[] = []; u: number[] = []; i: number[] = [];
  constructor(private seg: number, private every: number) { }
  /** Joins rings of points; they run so that the outside is outside when the rings go up. Ends get points of their own, so that hems stay sharp. */
  skin(rows: Point[][], slot: number, x = 0, y = 0, caps = true) {
    const n = rows[0].length, put = (q: Point) => { this.p.push(...q.p); this.e.push(...q.e, slot); this.c.push(q.t); this.u.push(x, y); return this.c.length - 1; }, s = this.c.length; for (const r of rows) r.forEach(put);
    for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, a = s + r * n; this.i.push(a + k, a + n + k, a + n + m, a + k, a + n + m, a + m); }
    if (caps) for (const end of [0, 1]) { const r = rows[end ? rows.length - 1 : 0], o = r.map(q => put({ ...q, t: q.t * .7 })); for (let k = 1; k + 1 < n; k++) end ? this.i.push(o[0], o[k + 1], o[k]) : this.i.push(o[0], o[k], o[k + 1]); }
  }
  private thin<T>(l: T[]) { return l.filter((_, k) => k === 0 || k === l.length - 1 || k % this.every === 0 || l.length < 5); }
  /** upright: every ring lies level */
  loft(rings: Ring[], slot: number, how: Partial<How> = {}) {
    const { seg = this.seg, square = 1, gap } = how, L = this.thin(rings); if (L.at(-1)!.c[1] < L[0].c[1]) L.reverse();
    this.skin(L.map(q => { const g = gap?.(q.c[1]) ?? 0, n = g ? seg - 2 : seg; return Array.from({ length: seg }, (_, k) => { const inner = k >= n, a = Math.PI / 2 + (g ? inner ? (k === n ? -g : g) : g + k / (n - 1) * (Math.PI * 2 - 2 * g) : k / seg * Math.PI * 2), C = Math.cos(a), S = Math.sin(a), x = Math.sign(C) * Math.abs(C) ** square, z = Math.sign(S) * Math.abs(S) ** square, m = inner ? .8 : 1, [b, w] = q.pull ? q.pull(x, z) : [q.b ?? q.a, q.w ?? 0];
      return { p: [q.c[0] + x * q.r[0] * m, q.c[1], q.c[2] + z * q.r[1] * m], e: [q.a, b, Math.round(w * 255)], t: (q.t ?? 1) * (inner ? .5 : g && (k === 0 || k === n - 1) ? .8 : 1) }; }); }), slot, how.x, how.y, how.caps);
  }
  /** along a path: every ring stands square to it. r: half width along `ref`, and across it */
  tube(rings: Ring[], slot: number, ref: P3 = [1, 0, 0], how: Partial<How> = {}) {
    const { seg = this.seg, square = 1 } = how, L = this.thin(rings);
    this.skin(L.map((q, i) => { const a = L[Math.max(0, i - 1)].c, b = L[Math.min(L.length - 1, i + 1)].c, d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), t = dot(ref, d), u = norm([ref[0] - d[0] * t, ref[1] - d[1] * t, ref[2] - d[2] * t]), v = cross(u, d);
      return Array.from({ length: seg }, (_, k) => { const A = k / seg * Math.PI * 2, C = Math.cos(A), S = Math.sin(A), x = Math.sign(C) * Math.abs(C) ** square * q.r[0], z = Math.sign(S) * Math.abs(S) ** square * q.r[1]; return { p: [0, 1, 2].map(j => q.c[j] + u[j] * x + v[j] * z), e: [q.a, q.b ?? q.a, Math.round((q.w ?? 0) * 255)], t: q.t ?? 1 }; }); }), slot, how.x, how.y, how.caps);
  }
  ball(c: number[], r: number[], bone: number, slot: number, t = 1, seg = 6, y = 0) { this.loft([-1, -.7, 0, .7, 1].map(h => ({ c: [c[0], c[1] + h * r[1], c[2]], r: [r[0], r[2]].map(q => q * Math.sqrt(Math.max(.002, 1 - h * h))), a: bone, t })), slot, { seg, y }); }
  /** position, normal, what the shader draws, colour + material 36, bones + weight + slot: the layout of all other models */
  pack() { const n = this.p.length / 3, N = new Float32Array(n * 3), p = this.p; for (let k = 0; k < this.i.length; k += 3) { const a = this.i[k] * 3, b = this.i[k + 1] * 3, c = this.i[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
    // cloth of one colour runs over the shoulders and between the legs without a crease, although trunk and limbs are separate pieces
    for (const [slot, x0, y0, y1] of [[UPPER, .1, 1.24, 1.47], [LOWER, 0, .72, .93]]) { const l: number[] = []; for (let k = 0; k < n; k++) if (this.e[k * 4 + 3] === slot && Math.abs(p[k * 3]) > x0 && p[k * 3 + 1] > y0 && p[k * 3 + 1] < y1) { const q = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let j = 0; j < 3; j++) N[k * 3 + j] /= q; l.push(k); }
      l.sort((a, b) => p[a * 3 + 1] - p[b * 3 + 1]); const soft = new Float32Array(l.length * 3), add = (i: number, k: number, w: number) => { soft[i * 3] += N[k] * w; soft[i * 3 + 1] += N[k + 1] * w; soft[i * 3 + 2] += N[k + 2] * w; };
      for (let i = 0; i < l.length; i++) { const a = l[i] * 3; add(i, a, 1); for (let j = i + 1; j < l.length; j++) { const b = l[j] * 3, y = p[b + 1] - p[a + 1]; if (y > .06) break; const x = p[b] - p[a], z = p[b + 2] - p[a + 2], d = x * x + y * y + z * z; if (d > .0036 || N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] < 0) continue; const w = Math.exp(-d / .0009); add(i, b, w); add(j, a, w); } }
      l.forEach((k, i) => { for (let j = 0; j < 3; j++) N[k * 3 + j] = soft[i * 3 + j]; }); }
    const f = new Float32Array(n * 8), i8 = new Int8Array(f.buffer), u8 = new Uint8Array(f.buffer); for (let k = 0; k < n; k++) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { f[k * 8 + j] = p[k * 3 + j]; i8[k * 32 + 12 + j] = Math.round(N[k * 3 + j] / l * 127); u8[k * 32 + 24 + j] = Math.min(255, Math.round(this.c[k] * 200)); } f[k * 8 + 4] = this.u[k * 2]; f[k * 8 + 5] = this.u[k * 2 + 1]; u8[k * 32 + 27] = 36; for (let j = 0; j < 4; j++) u8[k * 32 + 28 + j] = this.e[k * 4 + j]; } return { v: f, i: new Uint32Array(this.i) }; }
}

/** What each build wears. `hem`: how far down the top reaches. */
interface Look { woman?: boolean; top: 'jacket' | 'coat' | 'hoodie' | 'puffer' | 'blazer' | 'dress' | 'jumper'; hem: number; hair: 'short' | 'swept' | 'long' | 'bob' | 'bun' | 'tail'; beard?: boolean; hat?: boolean; scarf?: boolean; pack?: boolean; bag?: boolean; boots?: number; /** wide or narrow trouser legs */ leg?: number }
export const LOOKS: Look[] = [
  { top: 'jacket', hem: .86, hair: 'swept' }, { top: 'coat', hem: .55, hair: 'short', hat: true, scarf: true }, { top: 'hoodie', hem: .84, hair: 'short', pack: true, leg: .95 }, { top: 'puffer', hem: .82, hair: 'swept', beard: true }, { top: 'blazer', hem: .79, hair: 'short', leg: .97 },
  { woman: true, top: 'jacket', hem: .88, hair: 'long', leg: .84, boots: .2 }, { woman: true, top: 'coat', hem: .52, hair: 'bun', bag: true, leg: .76, boots: .34 }, { woman: true, top: 'dress', hem: .5, hair: 'bob', leg: .7 }, { woman: true, top: 'puffer', hem: .74, hair: 'tail', hat: true, leg: .8, boots: .26 }, { woman: true, top: 'jumper', hem: .84, hair: 'bob', scarf: true, bag: true, leg: 1.12 }];

/** trunk: height, half width, half depth, how far forward */
const TRUNK = [[[.8, .16, .112, -.004], [.92, .166, .118, -.006], [1.02, .156, .11, 0], [1.12, .155, .108, .004], [1.22, .166, .114, .006], [1.32, .176, .12, .004], [1.38, .183, .11, 0], [1.415, .173, .096, -.004], [1.447, .13, .078, -.008], [1.485, .066, .06, -.012]],
  [[.8, .164, .114, -.006], [.92, .17, .12, -.008], [1, .154, .108, -.002], [1.09, .128, .095, .002], [1.18, .133, .1, .006], [1.265, .146, .122, .013], [1.33, .148, .112, .007], [1.38, .154, .097, 0], [1.415, .144, .083, -.004], [1.447, .102, .067, -.008], [1.485, .056, .056, -.012]]].map(curve);
/** head: height, how far forward, half width, half depth */
const SKULL = curve([[1.5, .042, .016, .02], [1.506, .034, .033, .042], [1.52, .024, .048, .062], [1.54, .016, .0565, .075], [1.57, .012, .064, .084], [1.61, .008, .07, .09], [1.65, .004, .0745, .095], [1.69, 0, .073, .095], [1.72, -.002, .061, .081], [1.738, -.003, .04, .054], [1.746, -.003, .012, .016]]);
/** hair begins above this height, by angle from the front */
const LINE = { short: curve([[0, 1.7], [.45, 1.704], [.8, 1.69], [1, 1.66], [1.18, 1.628], [1.36, 1.615], [1.52, 1.648], [1.85, 1.643], [2.1, 1.58], [3.15, 1.54]]), full: curve([[0, 1.702], [.5, 1.698], [.85, 1.67], [1.08, 1.6], [1.25, 1.53], [1.4, 1.49], [3.15, 1.48]]), up: curve([[0, 1.702], [.5, 1.7], [.85, 1.68], [1.1, 1.64], [1.35, 1.632], [1.55, 1.645], [1.85, 1.63], [2.2, 1.57], [3.15, 1.55]]) };

/** The face: how far it stands out from the plain skull at x, y. */
function relief(x: number, y: number, woman: boolean, beard: boolean) {
  const ax = Math.abs(x), k = woman ? .85 : 1, b = clamp((1.65 - y) / .053, 0, 1), nose = y > 1.597 ? .002 + .021 * b ** 1.3 : .023 * sst(1.583, 1.597, y);
  return nose * k * bell(x, .006 + .0045 * b) + .0055 * k * bell(ax - .0105, .0055) * bell(y - 1.592, .006) + (woman ? .002 : .0045) * bell(ax - .03, .022) * bell(y - 1.655, .008) - .0085 * bell(ax - .031, .0145) * bell(y - 1.634, .0095) + .0045 * bell(ax - .031, .009) * bell(y - 1.632, .006) + .0035 * bell(ax - .045, .016) * bell(y - 1.606, .013)
    + .0045 * bell(ax, .019) * bell(y - 1.5585, .0045) + .0055 * bell(ax, .016) * bell(y - 1.5465, .005) - .003 * bell(ax, .022) * bell(y - 1.5525, .0022) - .003 * bell(ax, .02) * bell(y - 1.535, .006) + (woman ? .003 : .006) * bell(ax, .02) * bell(y - 1.517, .011) - .002 * bell(ax, .004) * bell(y - 1.57, .008) + (beard ? .009 * sst(1.575, 1.535, y) * (1 - bell(ax, .02) * bell(y - 1.552, .009)) : 0);
}
/** A shell round the head: `out` gives its distance from the skull by angle from the front and height. Used for the head itself, hair and hats. */
function shell(m: Shape, ys: number[], seg: number, slot: number, woman: boolean, out: (a: number, y: number, x: number, row: number) => number, y0 = 0, tint: (a: number, y: number) => number = () => 1, sink: (a: number, y: number) => number = () => 0 /* lowers a point */) {
  m.skin(ys.map(y0r => Array.from({ length: seg }, (_, k) => { const t = k / seg * Math.PI * 2, s = t - .42 * Math.sin(t) /* more points in the face */, S = -Math.sin(s), C = Math.cos(s), a = Math.PI - Math.abs(Math.PI - s), y = y0r - sink(a, y0r), [cz, rx, rz] = SKULL(y), w = woman ? mix(.91, .97, sst(1.51, 1.6, y)) : 1, x = S * rx * w, d = out(a, y, x, y0r), lift = sst(1.7, 1.746, y); return { p: [x + S * d * (1 - lift * .4), y + d * lift, cz + C * (rz * (woman ? .97 : 1) + d)], e: [2, 2, 0], t: tint(a, y0r) }; })), slot, 0, y0);
}
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, k) => a + (b - a) * k / n);

export function bodyMesh(variant: number, lod: number) {
  const R = REST[variant], K = LOOKS[variant], woman = !!K.woman, m = new Shape([20, 12, 7][lod], [1, 1, 2][lod]), at = (k: number) => [R[k * 3], R[k * 3 + 1], R[k * 3 + 2]], fine = lod < 2, best = lod === 0, limb = [14, 9, 5][lod], trunk = TRUNK[+woman];
  const open = K.top === 'jacket' || K.top === 'blazer', long = K.hem < .7, quilt = K.top === 'puffer', thick = { jacket: .014, coat: .016, hoodie: .012, puffer: .024, blazer: .011, dress: .003, jumper: .01 }[K.top];
  const puff = (y: number) => quilt && fine ? .013 * (Math.sqrt(Math.abs(Math.sin(y / .075 * Math.PI))) - .7) : 0, on = (a: number[], b: number[], t: number) => a.map((q, k) => mix(q, b[k], t));

  // ---- trunk: hips in trousers, a shirt, and over it whatever is worn; below the hips cloth follows the thighs
  const share = (y: number) => sst(.98, 1.24, y), pull = (y: number) => { const w = .95 * sst(1.02, .76, y); return (q: number): [number, number] => [q > 0 ? 7 : 8, w * sst(0, .45, Math.abs(q))]; };
  const cloth = (y: number, off: number, t = 1): Ring => { const [x, z, c] = trunk(Math.max(.8, y)), f = sst(.9, .5, y); return { c: [0, y, c], r: [x + off + f * (K.top === 'dress' ? .055 : .028), z + off + f * .045], a: 0, t, ...(y < .95 ? { pull: pull(y) } : { b: 1, w: share(y) }) }; };
  const ys = (a: number, b: number, d: number[]) => steps(a, b, Math.max(2, Math.round((b - a) / d[lod])));
  if (!long) m.loft([{ c: [0, .815, 0], r: [.06, .05], a: 0, t: .7 }, { c: [0, .84, -.002], r: [.11, .085], a: 0, t: .85 }, { c: [0, .87, -.003], r: [.145, .102], a: 0 }, { c: [0, .93, -.004], r: [.16, .11], a: 0 }, { c: [0, 1.0, 0], r: [.15, .104], a: 0 }], LOWER, { caps: false });
  if (open && fine) m.loft(ys(.95, 1.485, [.045, .08]).map(y => cloth(y, best ? .001 : -.006)), INNER, { square: .94, caps: false });
  const shut = K.top === 'blazer' ? (y: number) => Math.max(.05, mix(.06, .5, sst(1.08, 1.4, y)) + .25 * sst(1.0, K.hem, y)) : (y: number) => .3 + .12 * sst(1.2, 1.46, y), line = { jacket: SEAMS, blazer: SEAMS, coat: BUTTONS, puffer: ZIP, hoodie: PLAIN, dress: PLAIN, jumper: PLAIN }[K.top];
  const waist = (y: number) => K.top === 'coat' && woman ? -.012 * bell(y - 1.09, .07) : 0, rib = (y: number) => K.top === 'jacket' || K.top === 'hoodie' || K.top === 'jumper' ? -.004 * sst(K.hem + .055, K.hem + .02, y) : 0;
  m.loft([...ys(K.hem, 1.38, quilt ? [.0187, .0375, .15] : [.04, .075, .15]), ...(fine ? [1.4, 1.42, 1.44, 1.46] : [1.43]), 1.484].map((y, k) => cloth(y, (thick + puff(y) + waist(y) + rib(y)) * (1 - .75 * sst(1.4, 1.484, y)), k ? 1 : .8)), UPPER, { square: .94, gap: open && fine ? shut : undefined, x: line });
  if (K.top === 'coat' && woman && fine) m.loft([1.068, 1.076, 1.104, 1.112].map((y, k) => cloth(y, k % 3 ? .013 : .002, .72)), UPPER);

  // ---- round the neck
  const neck = (y: number, x: number, z: number, c: number, w = .1, t = 1): Ring => ({ c: [0, y, c], r: [x, z], a: 1, b: 2, w, t });
  if (fine) {
    if (K.scarf) { for (const [y, r, t] of [[1.462, .086, .92], [1.497, .076, 1]]) m.loft([[-.024, -.014], [-.017, 0], [0, .008], [.017, 0], [.024, -.014]].map(([h, o]) => neck(y + h, r + o, r + o + .002, .002, .15, t)), EXTRA); m.tube([[1.47, .1], [1.4, .128], [1.3, .146], [1.2, .15], [1.12, .146]].map(([y, z], k) => ({ c: [.045 + k * .004, y, z - (woman ? .004 : 0)], r: [.034, .009], a: 1, b: 0, w: 1 - share(y), t: k === 4 ? .8 : 1 })), EXTRA, [1, 0, 0], { seg: 8, square: .6 }); }
    else if (K.top === 'hoodie') { m.tube([[-.012, 1.475, .085, .018], [.05, 1.485, .062, .024], [.085, 1.49, .01, .028], [.082, 1.478, -.055, .036], [0, 1.462, -.1, .05], [-.082, 1.478, -.055, .036], [-.085, 1.49, .01, .028], [-.05, 1.485, .062, .024], [.012, 1.473, .087, .018]].map(([x, y, z, r]) => ({ c: [x, y, z], r: [r, r * .8], a: 1, b: 2, w: .08, t: .94 })), UPPER, [0, 1, 0], { seg: best ? 10 : 6, caps: false }); if (best) for (const d of [-1, 1]) m.tube([[1.455, .098], [1.4, .125], [1.33, .139], [1.27, .142]].map(([y, z]) => ({ c: [.032 * d, y, z], r: [.0032, .0032], a: 1 })), INNER, [1, 0, 0], { seg: 5 }); }
    else if (K.top !== 'dress') { const tall = quilt ? .055 : K.top === 'coat' ? .045 : K.top === 'jumper' ? .022 : .035, w = quilt ? .074 : .066, g = K.top === 'jumper' ? undefined : () => quilt ? .3 : .45; m.loft([neck(1.468, w + .012, w + .01, -.01, 0, .9), neck(1.476 + tall * .5, w + .006, w + .006, -.01, .1), neck(1.476 + tall, w, w + .002, -.01, .15), neck(1.474 + tall, w - .008, w - .006, -.01, .15, .6), neck(1.47, w - .012, w - .01, -.01, .1, .5)].sort(() => 0), UPPER, { gap: g, caps: false }); }
    if (open) { m.loft([neck(1.462, .068, .064, -.01, 0), neck(1.492, .062, .062, -.008, .15), neck(1.505, .059, .06, -.006, .25), neck(1.506, .054, .055, -.006, .25, .6)], INNER, { gap: K.top === 'blazer' ? () => .12 : undefined, caps: false }); }
    if (K.top === 'blazer') { m.tube([[1.487, .054, .013], [1.468, .068, .015], [1.45, .08, .011], [1.4, .109, .017], [1.32, .132, .022], [1.24, .1285, .026], [1.16, .122, .028]].map(([y, z, w]) => ({ c: [0, y, z], r: [w, .005], a: 1, b: 0, w: 1 - share(y) })), EXTRA, [1, 0, 0], { seg: 8, square: .7 }); // tie
      for (const d of [-1, 1]) { const E = (y: number, inn: number, wide: number): Ring => { const g = shut(y), [x, z, c] = trunk(y), a = g + inn, o = thick + .004; return { c: [Math.sin(a) * (x + o) * d, y, c + Math.cos(a) * (z + o)], r: [wide, .0035], a: 1, b: 0, w: 1 - share(y), t: .84 }; }; m.tube([E(1.1, .03, .004), E(1.2, .1, .018), E(1.3, .16, .03), E(1.365, .2, .04), E(1.385, .16, .026), E(1.42, .14, .024)], UPPER, [1, 0, 0], { seg: 6, square: .7 }); } }
  }

  for (const s of [0, 1]) { const d = s ? -1 : 1, sh = at(SHL + s), el = at(ELL + s), ha = at(HAL + s), hi = at(HIL + s), kn = at(KNL + s), an = at(ANL + s), k = woman ? .84 : 1, U = 3 + s, W = 5 + s, X = sh[0] * d;
    // ---- sleeves run out of the trunk and over the shoulder
    const o = thick * .55, arm = (c: number[], r: number, a: number, b = a, w = 0, t = 1, q = 0): Ring => ({ c, r: [r * k + o + q, r * k * 1.06 + o + q], a, b, w, t }), S = (x: number, y: number, r: number, w: number, t = 1) => arm([d * (X + x), y, -.002], r, 1, U, w, t), fluff = (t: number) => quilt && best ? .009 * (Math.sqrt(Math.abs(Math.sin(t * Math.PI))) - .7) : 0, cuff = K.top === 'jacket' || K.top === 'hoodie' || K.top === 'jumper' ? .8 : 1;
    const low = quilt && best ? steps(.1, .95, 13).map(t => arm(on(el, ha, t), mix(.044, .037, t), W, W, 0, 1, fluff(t * 3.6))) : [arm(on(el, ha, .28), .043, W), arm(on(el, ha, .6), .039, W), arm(on(el, ha, .86), .035, W)];
    m.tube([S(-.09, 1.34, .04, 0), S(-.05, 1.345, .046, .2), S(-.024, 1.342, .0515, .45), S(-.003, 1.327, .056, .7), S(.01, 1.297, .056, .92), ...(quilt && best ? steps(.52, .86, 5).map(t => arm(on(sh, el, t), mix(.054, .046, t), U, U, 0, 1, fluff(t * 3.4))) : [arm(on(sh, el, .56), .052, U), arm(on(sh, el, .75), .048, U)]), arm(on(sh, el, .93), .045, U, W, .3), arm(on(el, ha, .08), .0445, U, W, .72), ...low, arm(on(el, ha, .9), .034 * cuff, W, W, 0, .9), arm(on(el, ha, 1.0), .033 * cuff, W, W, 0, .9)], UPPER, [1, 0, 0], { seg: limb });
    if (open && best) m.tube([arm(on(el, ha, .97), .027, W), arm(on(el, ha, 1.045), .027, W)].map(q => ({ ...q, r: q.r.map(x => x - o + .002) })), INNER, [1, 0, 0], { seg: limb });
    // ---- hands: the palm looks at the thigh
    const H = (x: number, y: number, z: number, rx: number, rz: number, t = 1): Ring => ({ c: [ha[0] - d * x * k, ha[1] - y * (woman ? .93 : 1), ha[2] + z * k + .004], r: [rx * k, rz * k], a: W, t }), sk = { seg: best ? 10 : 6, y: 0 };
    if (best) { m.tube([H(0, -.03, 0, .021, .028), H(0, .008, .001, .019, .027), H(0, .035, .003, .0165, .036), H(.001, .07, .004, .0155, .041), H(.003, .092, .004, .012, .038)], SKIN, [1, 0, 0], sk);
      [[.032, .074, .0085], [.0125, .082, .009], [-.0075, .077, .0088], [-.0265, .06, .0077]].forEach(([z, l, r], n) => { const b = .086 - n * .002, c = .1 + n * .05; m.tube([H(.002, b - .012, z, r, r, .9), H(.004, b + l * .32, z * 1.02, r * .98, r * .98), H(.006 + l * c * .9, b + l * .66, z, r * .9, r * .9), H(.008 + l * c * 2.1, b + l * .93, z * .97, r * .74, r * .74), H(.008 + l * c * 2.4, b + l, z * .96, r * .3, r * .3)], SKIN, [1, 0, 0], { seg: 6 }); });
      m.tube([H(.004, .018, .02, .011, .013, .95), H(.01, .042, .043, .0115, .012), H(.016, .072, .057, .0095, .0098), H(.02, .096, .062, .0075, .0078), H(.021, .104, .063, .003, .003)], SKIN, [1, 0, 0], { seg: 7 }); }
    else m.tube([H(0, -.03, 0, .021, .028), H(0, .03, .004, .017, .034), H(.003, .085, .006, .014, .042), H(.012, .14, .002, .011, .033), H(.024, .172, 0, .006, .02)], SKIN, [1, 0, 0], sk);
    // ---- legs
    const T = 7 + s, C = 9 + s, wide = K.leg ?? 1, G = (y: number, r: number, z: number, f: number, a: number, b = a, w = 0, t = 1): Ring => { const p = y > kn[1] ? on(hi, kn, (hi[1] - y) / (hi[1] - kn[1])) : on(kn, an, (kn[1] - y) / (kn[1] - an[1])), q = mix(1, wide, sst(.85, .6, y)); return { c: [p[0], y, p[2] + f], r: [r * q * (woman ? .97 : 1), z * q], a, b, w, t }; }, slim = wide < .9 ? 1 : 0;
    m.loft([G(.06 + slim * .02, mix(.057, .034, slim), mix(.066, .042, slim), .002, C, 11 + s, .3, .8), G(.1, mix(.055, .035, slim), mix(.063, .043, slim), 0, C, 11 + s, .12), G(.17, mix(.054, .042, slim), mix(.06, .05, slim), -.005, C), G(.27, mix(.055, .054, slim), .062, -.011, C), G(.36, .057, mix(.065, .07, slim), -.013, C), G(.44, .056, .064, -.004, T, C, .85), G(.5, .058, .066, .004, T, C, .5), G(.56, .061, .068, .004, T, C, .15), ...(long ? [G(.63, .064, .071, .002, T)] /* the rest is hidden, and would only poke through */ : [G(.66, .068, .075, .002, T), G(.76, .075, .081, -.002, T), G(.85, .076, .084, -.004, 0, T, .85), G(.915, .066, .085, -.004, 0, T, .4)])], LOWER, { seg: limb });
    // ---- shoes: a sole, the upper, and a shaft for boots
    const B = 11 + s, w = woman ? .87 : 1, F = (z: number, x: number, y: number, h: number, t = 1): Ring => ({ c: [an[0] + d * (.004 + .006 * sst(0, .15, z)), y, an[2] + z * (woman ? .92 : 1)], r: [x * w, h], a: B, t }), side: How = { seg: fine ? 12 : 6, square: .75 };
    m.tube([F(-.078, .02, .058, .022), F(-.068, .031, .063, .04), F(-.04, .036, .068, .05), F(.0, .037, .071, .054), F(.035, .039, .062, .044), F(.075, .042, .051, .032), F(.12, .045, .043, .025), F(.16, .041, .037, .02), F(.187, .028, .031, .013), F(.196, .012, .028, .006)], SHOE, [1, 0, 0], { ...side, square: .9 });
    if (fine) m.tube([F(-.083, .022, .014, .013), F(-.07, .036, .014, .014), F(.0, .038, .013, .013), F(.06, .043, .012, .012), F(.12, .048, .012, .012), F(.17, .041, .014, .012), F(.2, .02, .017, .01)], SOLE, [1, 0, 0], side);
    if (K.boots) m.loft([.07, .11, mix(.11, K.boots, .5), K.boots - .008, K.boots].map((y, n) => { const q = G(y, .046 + .012 * sst(.12, .3, y), .053 + .014 * sst(.12, .3, y), -.003 - .008 * sst(.12, .3, y), n ? C : B, C, n ? 0 : .4, n > 3 ? .75 : 1); return { ...q, r: [.042 + .011 * sst(.12, .3, y), .049 + .015 * sst(.12, .3, y)] }; }), SHOE, { seg: limb });
  }

  // ---- neck and head; eyes, brows and lips are painted on in the shader, on the relief made here
  const kind = woman ? 1 : K.beard ? 2 : 0, nx = woman ? .046 : .056; m.loft([{ c: [0, 1.4, -.012], r: [nx + .02, .056], a: 1 }, { c: [0, 1.46, -.008], r: [nx + .004, nx + .004], a: 1, b: 2, w: .25 }, { c: [0, 1.5, -.002], r: [nx - .001, nx + .003], a: 1, b: 2, w: .65 }, { c: [0, 1.56, .002], r: [nx + .001, nx + .006], a: 2, t: .8 }], SKIN, { y: kind, caps: false });
  const rows = best ? [1.5, 1.504, 1.51, ...steps(1.516, 1.666, 34), 1.676, 1.688, 1.702, 1.716, 1.728, 1.738, 1.746] : fine ? [1.5, 1.512, 1.53, 1.5525, 1.575, 1.594, 1.612, 1.633, 1.655, 1.68, 1.705, 1.73, 1.746] : [1.5, 1.52, 1.56, 1.6, 1.65, 1.7, 1.746];
  shell(m, rows, [36, 18, 8][lod], SKIN, woman, (a, y, x) => fine && a < 1.4 ? relief(x, y, woman, !!K.beard) * sst(1.4, .9, a) : 0, kind);
  if (fine) for (const d of [-1, 1]) { const x = d * (woman ? .068 : .0705); m.tube([[1.578, .006, .006, .004], [1.588, .009, .011, .007], [1.606, .012, .015, .009], [1.624, .014, .018, .011], [1.638, .014, .015, .012], [1.645, .011, .007, .01]].map(([y, w, r, q]) => ({ c: [x + d * q * .55, y, -.002 - (y - 1.61) * .22], r: [w * .5, r], a: 2 })), SKIN, [1, 0, 0], { seg: best ? 10 : 6, y: kind }); if (best) m.ball([x + d * .0118, 1.617, .001], [.0022, .013, .0075], 2, SKIN, .55, 7, kind); }

  // ---- hair: a shell that dives under the skin where none grows, so that the hairline is a clean cut
  const hs = [36, 18, 8][lod], mane = K.hair === 'long' || K.hair === 'bob', edge = LINE[mane ? 'full' : woman ? 'up' : 'short'], lift = K.hair === 'swept' ? .014 : mane ? .008 : 0, lock = best ? .0016 : 0;
  const from = (a: number) => edge(a)[0], grow = K.hat ? .003 : mane ? .011 : K.hair === 'short' ? .006 : .008; // rows run from 0 at the hairline to 1 at the crown
  shell(m, best ? [0, .012, .03, .06, .1, ...steps(.16, .88, 9), .94, .975, 1] : fine ? [0, .02, .08, .22, .4, .6, .8, .93, 1] : [0, .08, .4, .75, 1], hs, HAIR, woman, (a, y, _, row) => row === 0 ? -.005 : grow * sst(-.03, .1, row) + (lift * sst(1.66, 1.735, y) * (K.hair === 'swept' ? .5 + .5 * Math.cos(a) : 1) + lock * Math.sin(a * 23 + y * 70)) * sst(0, .15, row), 0, (_, row) => mix(.8, 1, sst(0, .1, row)), (a, row) => row - mix(from(a), 1.746, row));
  if (mane) { const l = K.hair === 'long', H = (y: number, z: number, x: number, r: number, w: number, t = 1): Ring => ({ c: [0, y, z], r: [x, r], a: 2, b: 1, w, t }); m.loft(l ? [H(1.27, -.142, .04, .012, 1, .85), H(1.31, -.136, .072, .024, 1), H(1.37, -.112, .088, .038, .95), H(1.43, -.075, .092, .058, .7), H(1.48, -.04, .089, .078, .35), H(1.54, -.014, .085, .094, .08), H(1.6, -.002, .083, .103, 0), H(1.64, 0, .078, .1, 0)] : [H(1.478, -.012, .07, .078, .1, .8), H(1.49, -.012, .084, .093, .08), H(1.53, -.008, .09, .102, 0), H(1.58, -.004, .087, .105, 0), H(1.63, 0, .08, .102, 0)], HAIR, { gap: () => 1.32 }); }
  if (K.hair === 'bun') m.ball([0, 1.712, -.112], [.042, .038, .036], 2, HAIR, .95, best ? 12 : 7);
  if (K.hair === 'tail' && fine) m.tube([[1.625, -.085, .02, 0], [1.628, -.115, .017, 0], [1.6, -.14, .024, .1], [1.53, -.156, .029, .3], [1.45, -.165, .025, .7], [1.38, -.165, .012, .9]].map(([y, z, r, w]) => ({ c: [0, y, z], r: [r, r * .8], a: 2, b: 1, w })), HAIR, [1, 0, 0], { seg: limb });
  if (K.hat) { const sink = (a: number, y: number) => .036 * sst(.4, 1.5, a) * sst(1.735, 1.71, y); shell(m, best ? [1.67, 1.672, 1.678, 1.69, 1.702, 1.706, 1.709, 1.718, 1.726, 1.734, 1.741, 1.746] : fine ? [1.67, 1.673, 1.69, 1.705, 1.709, 1.722, 1.735, 1.746] : [1.67, 1.69, 1.72, 1.746], hs, EXTRA, woman, (_a, _y, _x, row) => row < 1.671 ? .002 : .0125 + (row < 1.7055 ? .0055 : 0) + .012 * sst(1.7, 1.746, row), 0, (_, row) => Math.abs(row - 1.707) < .003 ? .72 : 1, sink); }

  // ---- what they carry
  if (K.pack && fine) { m.loft([[.99, .115, .04, -.165], [1.005, .14, .062, -.178], [1.1, .15, .078, -.19], [1.25, .148, .074, -.19], [1.37, .135, .06, -.178], [1.425, .11, .038, -.165], [1.435, .08, .02, -.16]].map(([y, x, z, c]) => ({ c: [0, y, c], r: [x, z], a: 1, b: 0, w: 1 - share(y) })), EXTRA, { square: .55 }); m.loft([[1.03, .09, .02], [1.045, .108, .03], [1.17, .108, .03], [1.185, .09, .02]].map(([y, x, z]) => ({ c: [0, y, -.25], r: [x, z], a: 1, b: 0, w: 1 - share(y), t: .88 })), EXTRA, { square: .5 });
    for (const d of [-1, 1]) m.tube([[.1, 1.4, -.135], [.108, 1.462, -.06], [.112, 1.458, .02], [.118, 1.4, .108], [.128, 1.29, .128], [.14, 1.18, .1], [.165, 1.1, .02], [.15, 1.06, -.1]].map(([x, y, z]) => ({ c: [x * d, y, z], r: [.022, .006], a: 1, b: 0, w: 1 - share(y), t: .85 })), EXTRA, [1, 0, 0], { seg: 6, square: .6 }); }
  if (K.bag && fine) { m.loft([[.7, .035, .13], [.712, .045, .142], [.82, .042, .138], [.925, .026, .128], [.935, .014, .12]].map(([y, x, z]) => ({ c: [.262, y, -.03], r: [x, z], a: 0 })), EXTRA, { seg: best ? 16 : 10, square: .5 });
    for (const z of [-1, 1]) m.tube([[.262, .91, .085], [.25, 1.05, .1], [.205, 1.25, .088], [.158, 1.4, .06], [.136, 1.462, .012]].map(([x, y, q]) => ({ c: [x, y, -.03 * sst(1.4, 1.1, y) + q * z], r: [.0045, .008], a: 1, b: 0, w: 1 - share(y), t: .8 })), EXTRA, [1, 0, 0], { seg: 5 }); }
  { const u = at(UMB), n = [16, 16, 8][lod], pole = (y: number, r: number, t = 1): Ring => ({ c: [u[0], u[1] + y, u[2]], r: [r, r], a: 13, t }); m.loft([pole(-.1, .012), pole(.02, .009), pole(.75, .006)], SHOE, { seg: 5 }); m.skin([pole(.7, .04, .5), pole(.665, .27, .5), pole(.61, .41, .5), pole(.53, .505, .6), pole(.54, .51), pole(.625, .42), pole(.69, .28), pole(.735, .1), pole(.8, .006)].map(q => Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2, r = q.r[0] * (k % 2 && n > 8 ? .965 : 1), low = k % 2 && n > 8 ? .02 * (q.r[0] / .5) ** 2 : 0; return { p: [q.c[0] + Math.cos(a) * r, q.c[1] + low, q.c[2] + Math.sin(a) * r], e: [13, 13, 0], t: q.t! }; })), EXTRA); }
  if (fine) { const h = at(HAR), Q = (x: number, t: number, y = 0): Ring => ({ c: [h[0] + x, h[1] - .115, h[2] + .012 + y], r: [.036 * t, .074 * t], a: 14 }); m.tube([Q(.024, .96), Q(.025, 1), Q(.031, 1), Q(.032, .96)], SHOE, [0, 0, 1], { seg: 12, square: .35 }); m.tube([Q(.0322, .9), Q(.0326, .9)], SCREEN, [0, 0, 1], { seg: 12, square: .3 }); }
  return m.pack();
}
