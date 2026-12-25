// Small helpers for matrices of 16 numbers, columns one after another, as in FBX, and for turns as quaternions x, y, z, w.
export function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
/** degrees about x, then y, then z */
export function euler([x, y, z]) {
  const [a, b, c] = [x, y, z].map(q => (q * Math.PI) / 180);
  const X = [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
  const Y = [Math.cos(b), 0, -Math.sin(b), 0, 0, 1, 0, 0, Math.sin(b), 0, Math.cos(b), 0, 0, 0, 0, 1];
  const Z = [Math.cos(c), Math.sin(c), 0, 0, -Math.sin(c), Math.cos(c), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  return mul(Z, mul(Y, X));
}
export function trs(t, r, s) {
  const o = [...r];
  for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[c * 4 + k] *= s[c];
  o[12] = t[0];
  o[13] = t[1];
  o[14] = t[2];
  return o;
}
export function inverse(m) {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m;
  const A = e * i - f * h;
  const B = c * h - b * i;
  const C = b * f - c * e;
  const q = 1 / (a * A + d * B + g * C);
  const o = [A, B, C, 0, f * g - d * i, a * i - c * g, c * d - a * f, 0, d * h - e * g, b * g - a * h, a * e - b * d, 0, 0, 0, 0, 1].map(v => v * q);
  o[15] = 1;
  o[12] = -(o[0] * x + o[4] * y + o[8] * z);
  o[13] = -(o[1] * x + o[5] * y + o[9] * z);
  o[14] = -(o[2] * x + o[6] * y + o[10] * z);
  return o;
}
export const point = (m, [x, y, z]) => [0, 1, 2].map(r => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
export const way = (m, [x, y, z]) => [0, 1, 2].map(r => m[r] * x + m[4 + r] * y + m[8 + r] * z);
export const origin = m => [m[12], m[13], m[14]];
export const sub = (a, b) => a.map((q, k) => q - b[k]);
export const add = (a, b) => a.map((q, k) => q + b[k]);
export const scale = (a, f) => a.map(q => q * f);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(...a);
export const unit = a => scale(a, 1 / (len(a) || 1));
