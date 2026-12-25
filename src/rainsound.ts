// The sound of rain, calculated once as three stereo loops: the wash of all distant drops, single drops on the road, and drops on the car roof. The end of each loop runs on into its beginning.
export const level = (d: Float32Array<ArrayBuffer>, rms: number) => { let s = 0; for (const v of d) s += v * v; const k = rms / Math.sqrt(s / d.length); for (let i = 0; i < d.length; i++) d[i] *= k; return d; };
export function wash(sr: number, sec: number) {
  const n = Math.round(sr * sec), d = new Float32Array(n), x = Float32Array.from({ length: n }, () => Math.random() * 2 - 1), lo = 1 - Math.exp(-2 * Math.PI * 5200 / sr), hi = 1 - Math.exp(-2 * Math.PI * 450 / sr); let a = 0, b = 0;
  for (let i = -4096; i < n; i++) { a += (x[(i + n) % n] - a) * lo; b += (a - b) * hi; if (i >= 0) d[i] = a - b; } return level(d, .1);
}
/** `rate` drops a second, each a short ring between two pitches (Hz) that dies away within about `fade` seconds */
export function drops(sr: number, sec: number, rate: number, low: number, high: number, fade: number) {
  const n = Math.round(sr * sec), d = new Float32Array(n);
  for (let k = rate * sec; k > 0; k--) { const at = Math.random() * n | 0, w = 2 * Math.PI * low * (high / low) ** Math.random() / sr, t = fade * (.4 + Math.random()) * sr, v = .25 + Math.random() ** 3, len = Math.min(n, t * 5 | 0); for (let i = 0; i < len; i++) d[(at + i) % n] += v * Math.exp(-i / t) * Math.min(1, i / 12) * (Math.sin(w * i) * .7 + (Math.random() - .5) * .9); }
  return level(d, .1);
}
export const RAIN = {
  wash: (sr: number) => wash(sr, 5.3), road: (sr: number) => drops(sr, 7.1, 260, 1400, 5200, .0035), roof: (sr: number) => drops(sr, 6.1, 110, 170, 720, .014),
};
export type RainLayer = keyof typeof RAIN;
/** How loud each layer is when it rains this hard, 0 to 1. Light rain is heard drop by drop, heavy rain as one wash. */
export const rainLevels = (rain: number, inside: boolean): Record<RainLayer, number> => rain <= 0 ? { wash: 0, road: 0, roof: 0 } : { wash: .85 * rain ** 1.3 * (inside ? .55 : 1), road: .5 * rain ** .6 * (inside ? .3 : 1), roof: (inside ? 1.1 : .16) * rain ** .7 };
