export type V3 = [number, number, number];
export type M4 = Float32Array;
export const mul = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function lookAt(e: V3, t: V3, up: V3 = [0, 1, 0]): M4 { const z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); }
/** Infinite far plane, reversed depth: 1 at the near plane, 0 at infinity. */
export const persp = (fov: number, asp: number, near: number): M4 => { const f = 1 / Math.tan(fov / 2); return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, -1, 0, 0, near, 0]); };
export const ortho = (r: number, n: number, f: number): M4 => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 1 / (n - f), 0, 0, 0, n / (n - f), 1]);
export function invert(m: M4): M4 {
  const a = Array.from({ length: 4 }, (_, r) => [m[r], m[4 + r], m[8 + r], m[12 + r], +(r === 0), +(r === 1), +(r === 2), +(r === 3)]);
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r; [a[c], a[p]] = [a[p], a[c]]; const d = a[c][c]; for (let k = 0; k < 8; k++) a[c][k] /= d; for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; } }
  const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c]; return o;
}
/** Frustum side + near planes from a view-projection matrix; works for both our projections. */
export const planes = (m: M4): number[][] => { const row = (i: number) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = row(3), out: number[][] = []; for (const i of [0, 1]) for (const s of [1, -1]) { const r = row(i); out.push(w.map((v, k) => v + s * r[k])); } return out; };
export const boxVisible = (p: number[][], a: number[], b: number[], o = 0, pad = 0, padY = 0) => { for (const q of p) if (q[0] * (q[0] > 0 ? b[o] + pad : a[o] - pad) + q[1] * (q[1] > 0 ? b[o + 1] + padY : a[o + 1] - pad) + q[2] * (q[2] > 0 ? b[o + 2] + pad : a[o + 2] - pad) + q[3] < 0) return false; return true; };
