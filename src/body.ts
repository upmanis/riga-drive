import { clamp, mix } from './math';
/** The people of the city: one skeleton for walking and for falling, and their bodies as meshes. All are adults. Metres; a person looks towards +z, their left is +x. */
export const HEAD = 0, SHL = 1, SHR = 2, ELL = 3, ELR = 4, HAL = 5, HAR = 6, HIL = 7, HIR = 8, KNL = 9, KNR = 10, ANL = 11, ANR = 12, UMB = 13, TOP = 14;
export const JOINTS = 15, BONES = 14, VARIANTS = 6, LODS = 3;
const rest = (woman: boolean) => { const s = woman ? .16 : .185, h = woman ? .1 : .095; return new Float32Array([0, 1.62, .02, s, 1.43, 0, -s, 1.43, 0, s + .045, 1.14, -.01, -s - .045, 1.14, -.01, s + .065, .89, .03, -s - .065, .89, .03, h, .93, 0, -h, .93, 0, h + .003, .5, .01, -h - .003, .5, .01, h + .005, .085, -.015, -h - .005, .085, -.015, 0, 1, .4, 0, 1.75, .4]); };
export const REST = Array.from({ length: VARIANTS }, (_, k) => rest(k > 2));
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
function frames(J: Float32Array, o: Float32Array, foot?: Float32Array) {
  const j = (a: number, k: number) => J[a * 3 + k], mid = (a: number, b: number, t: number[]) => { for (let k = 0; k < 3; k++) t[k] = (j(a, k) + j(b, k)) / 2; }; mid(SHL, SHR, A); mid(HIL, HIR, B); const ux = A[0] - B[0], uy = A[1] - B[1], uz = A[2] - B[2];
  const hx = j(HIL, 0) - j(HIR, 0), hy = j(HIL, 1) - j(HIR, 1), hz = j(HIL, 2) - j(HIR, 2), cx = j(SHL, 0) - j(SHR, 0), cy = j(SHL, 1) - j(SHR, 1), cz = j(SHL, 2) - j(SHR, 2);
  frame(o, 0, ux, uy, uz, hx, hy, hz, B[0], B[1], B[2]); frame(o, 1, ux, uy, uz, cx, cy, cz, A[0], A[1], A[2]); frame(o, 2, j(HEAD, 0) - A[0], j(HEAD, 1) - A[1], j(HEAD, 2) - A[2], cx, cy, cz, j(HEAD, 0), j(HEAD, 1), j(HEAD, 2));
  const limb = (k: number, a: number, b: number, from: number) => { const f = from * 12; frame(o, k, j(a, 0) - j(b, 0), j(a, 1) - j(b, 1), j(a, 2) - j(b, 2), o[f], o[f + 1], o[f + 2], j(a, 0), j(a, 1), j(a, 2)); };
  limb(3, SHL, ELL, 1); limb(4, SHR, ELR, 1); limb(5, ELL, HAL, 1); limb(6, ELR, HAR, 1); limb(7, HIL, KNL, 0); limb(8, HIR, KNR, 0); limb(9, KNL, ANL, 0); limb(10, KNR, ANR, 0);
  for (const s of [0, 1]) { const f = (9 + s) * 12, a = (ANL + s) * 3; let zx = o[f + 6] - o[f + 3] * .45, zy = o[f + 7] - o[f + 4] * .45, zz = o[f + 8] - o[f + 5] * .45; if (foot) { zx = foot[s * 3]; zy = foot[s * 3 + 1]; zz = foot[s * 3 + 2]; } const sx = o[f], sy = o[f + 1], sz = o[f + 2]; frame(o, 11 + s, zy * sz - zz * sy, zz * sx - zx * sz, zx * sy - zy * sx, sx, sy, sz, J[a], J[a + 1], J[a + 2]); }
  frame(o, 13, j(TOP, 0) - j(UMB, 0), j(TOP, 1) - j(UMB, 1), j(TOP, 2) - j(UMB, 2), 1, 0, 0, j(UMB, 0), j(UMB, 1), j(UMB, 2));
}
const flat = new Float32Array([0, 0, 1, 0, 0, 1]), RF = REST.map(r => { const o = new Float32Array(BONES * 12); frames(r, o, flat); return o; });
/** Bone matrices (three rows each) that carry the mesh of this variant from its rest pose to the joints J. */
export function bones(J: Float32Array, variant: number, scale: number, out: Float32Array, at: number, umbrella: boolean, foot?: Float32Array) {
  frames(J, F, foot); const R = RF[variant]; for (let b = 0; b < BONES; b++) { const f = b * 12, o = at + f, s = b === 13 && !umbrella ? 0 : scale; for (let r = 0; r < 3; r++) { let t = F[f + 9 + r]; for (let c = 0; c < 3; c++) { const m = (F[f + r] * R[f + c] + F[f + 3 + r] * R[f + 3 + c] + F[f + 6 + r] * R[f + 6 + c]) * s; out[o + r * 4 + c] = m; t -= m * R[f + 9 + c]; } out[o + r * 4 + 3] = t; } }
}

// ---------- walking ----------
export interface Gait { x: number; y: number; z: number; yaw: number; v: number; phase: number; scale: number; variant: number; time: number; phone: boolean; umbrella: boolean; crouch: number; limp: number }
/** metres covered by a left and a right step */
export const stride = (v: number, scale: number) => (.75 + .47 * v) * scale;
const P = new Float32Array(JOINTS * 3), ease = (t: number) => t * t * (3 - 2 * t);
export function pose(g: Gait, J: Float32Array, foot: Float32Array) {
  const R = REST[g.variant], v = g.v / g.scale, run = ease(clamp((v - 1.9) / 1.4, 0, 1)), go = clamp(v / .6, 0, 1), T = Math.PI * 2, c = g.crouch, set = (k: number, x: number, y: number, z: number) => { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; };
  const still = 1 - go, sway = Math.sin(g.time * .9) * .012 * still, half = (.75 + .47 * v) * mix(.62, .36, run) / 2 * go, stance = mix(.62, .36, run), hipY = .915 - .05 * run * go - .47 * c + Math.cos(g.phase * T * 2 + .6) * mix(.014, .035, run) * go, twist = Math.cos(g.phase * T) * .1 * go;
  for (const s of [0, 1]) { const side = s ? -1 : 1, p = (g.phase + s * .5) % 1, hx = R[HIL * 3] * side + sway, hz = side * twist * .1 - .1 * c; let fz = 0, fy = .085, pitch = 0;
    if (p < stance) { const t = p / stance, k = clamp((t - .6) / .4, 0, 1); fz = half * (1 - 2 * t); fy += .075 * k * k * go; pitch = (Math.max(0, 1 - t / .14) * .32 - .75 * k * k) * go; } else { const t = (p - stance) / (1 - stance); fz = half * (2 * ease(t) - 1); fy += (.075 * (1 - t) ** 2 + Math.sin(Math.PI * t) * mix(.035, .24 * (1.3 - t), run)) * go; pitch = mix(-.75, .32, t) * go; }
    const ax = (R[ANL * 3] + .02 * still + .07 * c) * side + sway * .2, az = fz - .015 + (s ? .16 : -.2) * c; let dy = fy - hipY, dz = az - hz; const dx = ax - hx, L = Math.hypot(dx, dy, dz), max = (L1 + L2) * .998; if (L > max) { dy *= max / L; dz *= max / L; } const l = Math.min(L, max), a = (L1 * L1 - L2 * L2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), q = Math.hypot(dy, dz) || 1; // the knee bends forwards
    set(HIL + s, hx, hipY, hz); set(KNL + s, hx + dx * a / l + side * .05 * c, hipY + dy * a / l + dz / q * h, hz + dz * a / l - dy / q * h); set(ANL + s, ax, hipY + dy, hz + dz); foot[s * 3] = side * .1; foot[s * 3 + 1] = Math.sin(pitch); foot[s * 3 + 2] = Math.cos(pitch); }
  const lean = .035 * go + .17 * run + c * .95, up = .5, sy = hipY + Math.cos(lean) * up, sz = Math.sin(lean) * up - .1 * c;
  for (const s of [0, 1]) { const side = s ? -1 : 1, x = R[SHL * 3] * side + sway * 1.5, z = sz - side * twist * .28, y = sy; set(SHL + s, x, y, z); const swing = -Math.cos((g.phase + s * .5) * T) * mix(.42, .85, run) * go + lean * .4, flex = mix(mix(.12, .3, go), 1.65, run); const phone = s === 1 && (g.phone || g.umbrella) && run < .5 && c < .1;
    if (phone) { set(ELR, x - .03, y - .27, z + .07); if (g.umbrella) set(HAR, x + .02, y - .1, z + .24); else set(HAR, x + .1, y - .16, z + .29); } else { const a = swing + .05, b = a + flex, ex = x + side * (.045 + .03 * run), ey = y - .29 * Math.cos(a), ez = z + .29 * Math.sin(a); set(ELL + s, ex, ey, ez); set(HAL + s, ex + side * (.02 - .1 * run), ey - .255 * Math.cos(b), ez + .255 * Math.sin(b)); } }
  const look = g.phone && !g.umbrella && run < .5 ? .075 : .02 + run * .02; set(HEAD, sway * 1.4, sy + .19 * Math.cos(lean * .6) - look * .3, sz + .19 * Math.sin(lean * .6) + look); const h = HAR * 3; set(UMB, P[h], P[h + 1] - .02, P[h + 2] + .03); set(TOP, P[h] + .04, P[h + 1] + .73, P[h + 2] - .06);
  const C = Math.cos(g.yaw), S = Math.sin(g.yaw), roll = g.limp * Math.sin(g.phase * T) * .05 * go; for (let k = 0; k < JOINTS; k++) { const o = k * 3, x = (P[o] + P[o + 1] * roll) * g.scale, z = P[o + 2] * g.scale; J[o] = g.x + x * C + z * S; J[o + 1] = g.y + P[o + 1] * g.scale; J[o + 2] = g.z - x * S + z * C; } for (const s of [0, 3]) { const x = foot[s], z = foot[s + 2]; foot[s] = x * C + z * S; foot[s + 2] = -x * S + z * C; }
}

// ---------- bodies ----------
/** colour of a surface: chosen per person, or fixed */ export const SKIN = 0, HAIR = 1, UPPER = 2, LOWER = 3, SHOE = 4, EXTRA = 5;
/** one cross-section: centre, half width and depth, the two bones that move it and the share of the second */
interface Ring { c: number[]; r: number[]; a: number; b?: number; w?: number; f?: (x: number, z: number) => number; pull?: (x: number, z: number) => [number, number] }
class Shape {
  p: number[] = []; e: number[] = []; c: number[] = []; i: number[] = [];
  constructor(private seg: number, private every: number) { }
  loft(rings: Ring[], slot: number, tint = 1, seg = this.seg, along: 'y' | 'z' = 'y', square = 1) {
    const L = rings.filter((_, k) => k === 0 || k === rings.length - 1 || k % this.every === 0 || rings.length < 5), s = this.p.length / 3;
    for (const q of L) for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), x = Math.sign(C) * Math.abs(C) ** square, z = Math.sign(S) * Math.abs(S) ** square, m = q.f ? q.f(x, z) : 1; if (along === 'y') this.p.push(q.c[0] + x * q.r[0] * m, q.c[1], q.c[2] + z * q.r[1] * m); else this.p.push(q.c[0] + x * q.r[0], q.c[1] - z * q.r[1], q.c[2]); const [b, w] = q.pull ? q.pull(x, z) : [q.b ?? q.a, q.w ?? 0]; this.e.push(q.a, b, Math.round(w * 255), slot); this.c.push(tint); }
    const flip = L.at(-1)!.c[along === 'y' ? 1 : 2] < L[0].c[along === 'y' ? 1 : 2], t = (a: number, b: number, c: number) => flip ? this.i.push(a, c, b) : this.i.push(a, b, c);
    for (let r = 0; r + 1 < L.length; r++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, a = s + r * seg; t(a + k, a + seg + k, a + seg + n); t(a + k, a + seg + n, a + n); } for (const [r, w] of [[0, 1], [L.length - 1, 0]]) for (let k = 1; k + 1 < seg; k++) { const a = s + r * seg; w ? t(a, a + k, a + k + 1) : t(a, a + k + 1, a + k); }
  }
  ball(c: number[], r: number[], bone: number, slot: number, tint = 1, seg = 6) { this.loft([-1, -.7, 0, .7, 1].map(h => ({ c: [c[0], c[1] + h * r[1], c[2]], r: [r[0], r[2]].map(q => q * Math.sqrt(Math.max(.002, 1 - h * h))), a: bone })), slot, tint, seg); }
  /** position, normal, spare, colour + material 36, bones + weight + slot: the layout of all other models */
  pack() { const n = this.p.length / 3, N = new Float32Array(n * 3), p = this.p; for (let k = 0; k < this.i.length; k += 3) { const [a, b, c] = [this.i[k] * 3, this.i[k + 1] * 3, this.i[k + 2] * 3], u = [0, 1, 2].map(j => p[b + j] - p[a + j]), v = [0, 1, 2].map(j => p[c + j] - p[a + j]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const o of [a, b, c]) for (let j = 0; j < 3; j++) N[o + j] += m[j]; }
    const f = new Float32Array(n * 8), i8 = new Int8Array(f.buffer), u8 = new Uint8Array(f.buffer); for (let k = 0; k < n; k++) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { f[k * 8 + j] = p[k * 3 + j]; i8[k * 32 + 12 + j] = Math.round(N[k * 3 + j] / l * 127); u8[k * 32 + 24 + j] = Math.min(255, Math.round(this.c[k] * 200)); } u8[k * 32 + 27] = 36; u8.set(this.e.slice(k * 4, k * 4 + 4), k * 32 + 28); } return { v: f, i: new Uint32Array(this.i) }; }
}
/** 0 jacket, 1 long coat, 2 hooded top and rucksack; 3 jacket, 4 long coat and bag, 5 dress */
export function bodyMesh(variant: number, lod: number) {
  const R = REST[variant], woman = variant > 2, long = variant === 1 || variant === 4 || variant === 5, dress = variant === 5, m = new Shape([14, 9, 6][lod], [1, 1, 2][lod]), at = (k: number) => [R[k * 3], R[k * 3 + 1], R[k * 3 + 2]], fine = lod < 2;
  // trunk and clothes
  const body = woman ? [[.82, .15, .108, 0], [.92, .168, .12, 0], [1.02, .148, .108, .15], [1.1, .13, .098, .5], [1.2, .142, .108, .85], [1.29, .155, .13, 1], [1.38, .15, .104, 1], [1.43, .118, .08, 1], [1.475, .06, .058, 1]] : [[.82, .155, .112, 0], [.92, .168, .12, 0], [1.02, .163, .114, .15], [1.12, .162, .112, .5], [1.22, .175, .12, .85], [1.32, .188, .127, 1], [1.39, .178, .11, 1], [1.44, .135, .086, 1], [1.478, .072, .064, 1]];
  const skirt = (y: number, x: number, z: number, w: number): Ring => ({ c: [0, y, 0], r: [x, z], a: 0, pull: q => [q > 0 ? 7 : 8, w * Math.min(1, Math.abs(q) * 1.6)] });
  m.loft([...(long ? [skirt(dress ? .52 : .56, .215, .185, .8), skirt(.66, .2, .165, .65), skirt(.76, .184, .14, .35)] : []), ...body.map(([y, x, z, w]) => ({ c: [0, y, 0], r: [x + (long || variant === 2 ? .006 : 0), z], a: 0, b: 1, w }))], UPPER, 1, undefined, 'y', .93);
  if (!long) m.loft([{ c: [0, .79, 0], r: [.12, .085], a: 0 }, { c: [0, .9, 0], r: [.158, .108], a: 0 }], LOWER);
  if (fine && !dress) { m.loft([{ c: [0, 1.44, -.012], r: [.088, .078], a: 1 }, { c: [0, 1.5, -.018], r: [.077, .076], a: 1, b: 2, w: .4 }], UPPER, .82); /* collar */ if (variant === 2) m.ball([0, 1.44, -.1], [.12, .07, .07], 1, UPPER, .9, 8); }
  for (const s of [0, 1]) { const d = s ? -1 : 1, sh = at(SHL + s), el = at(ELL + s), ha = at(HAL + s), hi = at(HIL + s), kn = at(KNL + s), an = at(ANL + s), on = (a: number[], b: number[], t: number) => a.map((q, k) => mix(q, b[k], t)), k = woman ? .87 : 1, wide = woman ? .9 : 1, U = 3 + s, W = 5 + s;
    m.loft([{ c: [sh[0] - d * .062, sh[1] + .028, 0], r: [.02, .035], a: 1, b: U, w: .15 }, { c: [sh[0] - d * .038, sh[1] + .017, 0], r: [.043, .055], a: 1, b: U, w: .35 }, { c: [sh[0] - d * .014, sh[1] - .008, 0], r: [.058 * k, .066 * k], a: 1, b: U, w: .6 }, { c: [sh[0] - d * .003, sh[1] - .035, 0], r: [.059 * k, .067 * k], a: 1, b: U, w: .85 }, { c: on(sh, el, .25), r: [.056 * k, .062 * k], a: U }, { c: on(sh, el, .65), r: [.052 * k, .055 * k], a: U }, { c: on(sh, el, .92), r: [.048 * k, .05 * k], a: U, b: W, w: .3 }, { c: on(el, ha, .1), r: [.047 * k, .049 * k], a: U, b: W, w: .75 }, { c: on(el, ha, .45), r: [.044 * k, .046 * k], a: W }, { c: on(el, ha, .97), r: [.037 * k, .039 * k], a: W }], UPPER);
    const h = (y: number, x: number, z: number, o = 0): Ring => ({ c: [ha[0] + d * .004, ha[1] - y, ha[2] + .006 + o], r: [x * k, z * k], a: W }); m.loft([h(-.02, .024, .03), h(.03, .023, .038, .003), h(.075, .021, .043, .006), h(.115, .017, .036, .008), h(.165, .009, .022, .012)], SKIN, 1, fine ? 8 : 5); if (!lod) m.loft([{ c: [ha[0] - d * .004, ha[1] - .035, ha[2] + .035], r: [.012, .013], a: W }, { c: [ha[0] - d * .012, ha[1] - .095, ha[2] + .06], r: [.008, .009], a: W }], SKIN, 1, 5);
    const T = 7 + s, C = 9 + s, bare = dress ? .84 : 1, G = (y: number, x: number, z: number, o: number, a: number, b = a, w = 0): Ring => { const t = y > kn[1] ? on(hi, kn, (hi[1] - y) / (hi[1] - kn[1])) : on(kn, an, (kn[1] - y) / (kn[1] - an[1])); return { c: [t[0], y, t[2] + o], r: [x * bare * wide, z * bare * wide], a, b, w }; };
    m.loft([...(long ? [G(.68, .06, .07, 0, T)] : [G(.92, .076, .1, 0, 0, T, .35), G(.84, .083, .1, 0, 0, T, .75), G(.74, .079, .09, 0, T)]), G(.62, .067, .075, .002, T), G(.54, .06, .066, .004, T, C, .25), G(.47, .057, .062, 0, T, C, .75), G(.37, .055, .063, -.012, C), G(.25, .05, .055, -.008, C), G(.1, dress ? .034 : .052, dress ? .04 : .058, 0, C, 11 + s, .25)], LOWER);
    const f = (z: number, x: number, y: number, h: number): Ring => ({ c: [an[0] + d * .004, y, an[2] + z], r: [x * wide, h], a: 11 + s }); m.loft([f(-.075, .024, .045, .032), f(-.055, .035, .05, .048), f(.0, .038, .056, .055), f(.06, .042, .045, .044), f(.12, .046, .032, .032), f(.17, .04, .026, .025), f(.2, .02, .02, .013)], SHOE, 1, fine ? 8 : 5, 'z', .8); }
  // neck and head; eyes, brows and lips are painted on in the shader
  m.loft([{ c: [0, 1.42, -.008], r: [.058, .058], a: 1 }, { c: [0, 1.47, 0], r: [.052, .056], a: 1, b: 2, w: .4 }, { c: [0, 1.55, .004], r: [.052, .06], a: 2 }], SKIN, .95);
  const skull = [[1.503, .05, .02, .026], [1.513, .043, .041, .048], [1.538, .031, .055, .071], [1.57, .023, .065, .084], [1.61, .016, .071, .091], [1.65, .01, .0745, .096], [1.69, .005, .071, .093], [1.72, .002, .057, .076], [1.739, 0, .034, .047], [1.746, 0, .01, .014]]; m.loft(skull.map(([y, z, a, b]) => ({ c: [0, y, z], r: [a * (woman ? .96 : 1), b], a: 2 })), SKIN, 1, [18, 10, 6][lod]);
  if (fine) { m.loft([{ c: [0, 1.632, .1], r: [.007, .008], a: 2 }, { c: [0, 1.6, .112], r: [.011, .013], a: 2 }, { c: [0, 1.588, .108], r: [.014, .012], a: 2 }, { c: [0, 1.58, .1], r: [.01, .008], a: 2 }], SKIN, 1, 6); for (const d of [-1, 1]) m.ball([.073 * d, 1.612, .006], [.009, .029, .017], 2, SKIN, .93, 5); }
  const cap = (y: number, z: number, a: number, b: number, front = 1): Ring => ({ c: [0, y, z], r: [a, b], a: 2, f: (_, q) => q > .25 ? mix(1, front, Math.min(1, (q - .25) * 3)) : 1 }), hs = [18, 10, 6][lod];
  if (variant === 1) m.loft([cap(1.66, .008, .079, .101), cap(1.7, .004, .08, .1), cap(1.735, .001, .066, .083), cap(1.76, 0, .035, .045), cap(1.766, 0, .01, .012)], EXTRA, 1, hs); // knitted hat
  else m.loft([...(woman && variant !== 4 ? [{ ...cap(1.36, -.075, .085, .035, .4), b: 1, w: .8 }, { ...cap(1.43, -.06, .09, .05, .3), b: 1, w: .4 }, cap(1.5, -.03, .086, .075, .2)] : []), cap(1.55, -.012, .068, .082, .3), cap(1.6, .002, .079, .092, .6), cap(1.65, .006, .083, .1, .8), cap(1.695, .003, .08, .102, .9), cap(1.735, .001, .067, .087), cap(1.758, 0, .04, .053), cap(1.766, 0, .012, .016)], HAIR, 1, hs);
  if (variant === 4) m.ball([0, 1.72, -.105], [.045, .042, .042], 2, HAIR, .95, 8); // hair tied up
  if (variant === 2 && fine) m.loft([{ c: [0, 1.02, -.175], r: [.13, .06], a: 1, w: 0 }, { c: [0, 1.06, -.185], r: [.15, .085], a: 1 }, { c: [0, 1.28, -.18], r: [.148, .08], a: 1 }, { c: [0, 1.42, -.155], r: [.12, .05], a: 1 }], EXTRA, 1, 10, 'y', .6);
  if (variant === 4 && fine) { m.loft([{ c: [.245, .72, -.02], r: [.045, .14], a: 0 }, { c: [.24, .93, -.02], r: [.035, .13], a: 0 }], EXTRA, 1, 8, 'y', .5); m.loft([{ c: [.215, .93, -.02], r: [.008, .02], a: 0 }, { c: [.165, 1.2, -.02], r: [.012, .125], a: 0, b: 1, w: .8 }, { c: [.12, 1.44, -.01], r: [.02, .095], a: 1 }], EXTRA, .8, 6); }
  { const u = at(UMB), pole = (y: number, r: number): Ring => ({ c: [u[0], u[1] + y, u[2]], r: [r, r], a: 13 }), n = [12, 8, 8][lod]; m.loft([pole(-.1, .012), pole(.02, .009), pole(.75, .006)], SHOE, .6, 5); m.loft([pole(.56, .5), pole(.65, .4), pole(.72, .24), pole(.76, .05), pole(.8, .006)], EXTRA, 1, n); } return m.pack();
}
