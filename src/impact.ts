/** Collision sounds, calculated from vibrating body panels, crumpling metal, plastic and glass. `kind`: what was hit. */
export const STONE = 0, METAL = 1, WOOD = 2, HEDGE = 3;
export type Hit = { v: number; kind: number; side: number };
type Mode = [freq: number, ring: number, gain: number]; // Hz, seconds to fall by 60 dB, loudness
const PANEL: Mode[] = [[74, .2, 1], [118, .24, .8], [173, .3, .85], [241, .34, .75], [322, .36, .7], [418, .3, .55], [563, .32, .5], [742, .26, .42], [981, .22, .34], [1290, .18, .28], [1730, .15, .22], [2340, .11, .17], [3120, .08, .12]];
const OTHER: Mode[][] = [
  [[92, .1, .7], [205, .06, .4], [1500, .03, .25], [3300, .025, .25]], // stone: hard and short
  [[146, .7, .4], [402, 1.1, .5], [788, 1.3, .42], [1304, 1, .34], [1948, .8, .24], [2722, .6, .16], [3626, .45, .1]], // iron post or fence: rings
  [[98, .16, .9], [187, .13, .8], [334, .09, .5], [612, .05, .25]], // wood: dull knock
  [],
];
/** One collision as mono samples. v = speed into the obstacle in m/s. */
export function impact(sr: number, v: number, kind: number, rnd = Math.random): Float32Array {
  const sev = Math.min(1, v / 12), soft = kind === HEDGE ? .3 : 1, len = Math.round(sr * (.45 + .95 * sev + (kind === METAL ? .5 : 0))), out = new Float32Array(len), blow = new Float32Array(len), grain = new Float32Array(len), TAU = 2 * Math.PI;
  // the blow itself: the bumper gives way, so slow knocks are round and fast ones sharp
  const w = Math.round(sr * (.011 - .007 * sev) * (kind === HEDGE ? 2.5 : 1)); for (let i = 0; i < w; i++) blow[i] = Math.sin(Math.PI * i / w) / w * 16 * soft;
  // crumpling: many small buckles, dense at first
  const crush = .06 + .42 * sev, count = Math.round(soft * (9 + 260 * sev ** 1.1)); for (let k = 0; k < count; k++) { const at = Math.floor(sr * crush * rnd() ** 1.7), n = Math.round(sr * (.0003 + .0016 * rnd())), g = (.25 + .75 * rnd() ** 2) * (1 - .75 * at / (sr * crush)) * (.25 + .75 * sev); for (let i = 0; i < n && at + i < len; i++) grain[at + i] += g * (rnd() * 2 - 1) * (1 - i / n); }
  const ring = (src: Float32Array, [f, t, g]: Mode, gain: number) => { const r = Math.exp(-6.9 / (t * sr)), c = 2 * r * Math.cos(TAU * f / sr), k = g * gain * Math.sin(TAU * f / sr); let y1 = 0, y2 = 0; for (let i = 0; i < len; i++) { const y = c * y1 - r * r * y2 + k * src[i]; out[i] += y; y2 = y1; y1 = y; } };
  const tune = .94 + .12 * rnd(); for (const [f, t, g] of PANEL) { const m: Mode = [f * tune * (.97 + .06 * rnd()), t * (1 + .7 * sev), g]; ring(blow, m, soft * Math.min(1, 260 / f + sev * .8)); ring(grain, m, (.8 + 1.5 * sev) * soft); }
  for (const [f, t, g] of OTHER[kind]) { const m: Mode = [f * (.96 + .08 * rnd()), t, g]; ring(blow, m, 1.1); ring(grain, m, .3); }
  // the crushing noise heard directly, a little duller for slow knocks
  let lp = 0, hp = 0; const a = 1 - Math.exp(-TAU * (1800 + 5200 * sev) / sr); for (let i = 0; i < len; i++) { lp += (grain[i] - lp) * a; hp += (lp - hp) * .05; out[i] += (lp - hp) * (.35 + .75 * sev); }
  if (kind === STONE || kind === HEDGE) { let q = 0; const n = kind === HEDGE ? .5 : .1 * sev, d = kind === HEDGE ? .16 + .2 * sev : .3; for (let i = 0; i < len; i++) { const x = (rnd() * 2 - 1) * (rnd() < .25 ? 1 : .2); q += (x - q) * .4; out[i] += (x - q) * n * Math.min(1, i / (sr * .006)) * Math.exp(-i / (sr * d)); } } // grit, or leaves
  if (v > 6 && kind !== HEDGE) for (let k = 0, n = Math.round(10 + 34 * sev); k < n; k++) { const at = Math.floor(sr * (.03 + .75 * rnd() ** 1.6)), f = 3200 + 6200 * rnd(), r = Math.exp(-1 / (sr * (.004 + .022 * rnd()))), g = .16 * sev * rnd() ** 1.5; let e = g; for (let i = at; i < len && e > .0004; i++, e *= r) out[i] += e * Math.sin(TAU * f * (i - at) / sr); } // lamp glass
  let top = 1e-6; for (const x of out) top = Math.max(top, Math.abs(x)); const fade = Math.round(sr * .04); for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i] / top * (2.2 + 2.6 * sev)) * Math.min(1, (len - i) / fade); return out;
}
/** Two seconds of metal dragged along a wall, made to loop without a seam. */
export function scrape(sr: number, rnd = Math.random): Float32Array {
  const n = sr * 2 | 0, x = sr * .1 | 0, o = new Float32Array(n + x), modes: Mode[] = [[310, .02, 1], [720, .025, .9], [1180, .03, .8], [1870, .025, .65], [2950, .02, .45], [4300, .015, .25]]; let hold = 0, amp = 1; const src = new Float32Array(n + x);
  for (let i = 0; i < src.length; i++) { if (--hold <= 0) { hold = sr * (.002 + .02 * rnd() ** 2); amp = .15 + .85 * rnd() ** 2; } src[i] = (rnd() * 2 - 1) * amp; } // sticks and slips
  for (const [f, t, g] of modes) { const r = Math.exp(-6.9 / (t * sr)), c = 2 * r * Math.cos(2 * Math.PI * f / sr); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { const y = c * a - r * r * b + src[i] * g * (1 - r) * 3; o[i] += y; b = a; a = y; } }
  for (let i = 0; i < x; i++) o[i] = o[i] * Math.sqrt(i / x) + o[n + i] * Math.sqrt(1 - i / x); const y = o.slice(0, n); let top = 0; for (const q of y) top = Math.max(top, Math.abs(q)); return y.map(q => q / top);
}
