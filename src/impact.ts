/** Collision sounds, calculated from the weight of the car, folding sheet metal, snapping plastic and breaking glass. `kind`: what was hit. */
export const STONE = 0, METAL = 1, WOOD = 2, HEDGE = 3, FLESH = 4;
export type Hit = { v: number; kind: number; side: number };
type Mode = [freq: number, ring: number, gain: number]; // Hz, seconds to fall by 60 dB, loudness
/** One collision as mono samples. v = speed into the obstacle in m/s. A car body does not ring: thin sheet folds, plastic snaps and glass breaks, all as short bursts of noise. So nothing here holds a note. */
export function impact(sr: number, v: number, kind: number, rnd = Math.random): Float32Array {
  const sev = Math.min(1, v / 12), leaf = kind === HEDGE, body = leaf ? .35 : 1, len = Math.round(sr * (.4 + 1.15 * sev)), out = new Float32Array(len), TAU = 2 * Math.PI, noise = () => rnd() * 2 - 1;
  /** a burst of noise around one pitch, so wide that no tone is heard; q below 1.6 */
  const burst = (at: number, dur: number, f: number, q: number, g: number, soft = .0006) => { const i0 = Math.floor(at * sr), n = Math.min(len - i0, Math.ceil(dur * 5 * sr)), w = TAU * Math.min(f, sr * .4) / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al, b = al / a0, c1 = -2 * Math.cos(w) / a0, c2 = (1 - al) / a0, k = Math.exp(-1 / (dur * sr)), up = 1 / (soft * sr), level = g * Math.sqrt(sr / f) * .3; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 1; for (let i = 0; i < n; i++) { const x = noise() * e * Math.min(1, i * up), y = b * (x - x2) - c1 * y1 - c2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; e *= k; out[i0 + i] += y * level; } };
  if (kind === FLESH) { // a person: a heavy, dull blow without any ring, the bonnet giving way under it, cloth
    let ph = 0; for (let i = 0; i < len; i++) { const t = i / sr, e = Math.exp(-t / (.035 + .04 * sev)) * Math.min(1, t / .002); ph += TAU * (48 + 60 * Math.exp(-t / .02)) / sr; out[i] += Math.sin(ph) * e; } burst(0, .022, 190, .7, 1.5, .001); burst(.002, .012, 520, .7, .8, .0006); burst(.004, .02 + .02 * sev, 1100, .5, .22, .002); if (v > 2.4) { burst(.012 + .02 * rnd(), .02, 300, .9, .8 * sev, .001); burst(.03 + .03 * rnd(), .012, 640, .8, .5 * sev, .0008); for (let k = 0; k < 5; k++) burst(.02 + .12 * rnd(), .006, 900 + 900 * rnd(), .8, .16 * sev, .0006); }
    let top = 1e-6; for (const x of out) top = Math.max(top, Math.abs(x)); return out.map((x, i) => Math.tanh(x / top * 1.7) * Math.min(1, (len - i) / (sr * .06)));
  }
  // the weight of the car: a dull push that sinks in pitch, with a low rumble around it
  { const d = .05 + .075 * sev, top = 105 - 25 * sev; let ph = 0; for (let i = 0; i < len; i++) { const t = i / sr, e = Math.exp(-t / d) * Math.min(1, t / .003); if (e < 1e-4 && t > .02) break; ph += TAU * (38 + (top - 38) * Math.exp(-t / .045)) / sr; out[i] += Math.sin(ph) * e * (.75 + .5 * sev) * body; } burst(0, d * .9, 120, .7, 1.1 * body, .003); burst(0, .03 + .03 * sev, 330, .7, .9 * body, .0015); }
  // sheet metal folding: a few large folds, each made of many small ones, thinning out
  const crush = .05 + .5 * sev, folds = leaf ? 1 : 1 + Math.round(4 * sev); for (let k = 0; k < folds; k++) { const at = k ? crush * (.12 + .88 * rnd()) * .8 : 0, size = (k ? .35 + .45 * rnd() : 1) * (.3 + .9 * sev) * body; burst(at, .025 + .06 * sev * rnd(), 420 + 500 * rnd(), .6, size * 1.1); const n = Math.round(6 + 46 * sev); for (let i = 0; i < n; i++) { const t = at + (.02 + .2 * sev) * rnd() ** 1.8, f = 260 * 2 ** (3.9 * rnd()); burst(t, .003 + .016 * rnd() ** 2, f, .7 + .8 * rnd(), size * (.12 + .75 * rnd() ** 3) * (f > 2000 ? .75 : 1)); } }
  // the crushing itself: noise that sticks and slips
  if (!leaf && v > 2.5) { let hold = 0, amp = 0, lp = 0, hp = 0, cur = 0; const a = 1 - Math.exp(-TAU * (1300 + 2400 * sev) / sr); for (let i = 0; i < len; i++) { if (--hold <= 0) { hold = sr * (.0015 + .016 * rnd() ** 2); amp = rnd() ** 2.2; } cur += (amp - cur) * .02; lp += (noise() * cur - lp) * a; hp += (lp - hp) * .035; out[i] += (lp - hp) * 1.5 * sev * Math.exp(-i / sr / (crush * .45)); } }
  if (!leaf) for (let k = 0, n = Math.round(1 + 9 * sev); k < n; k++) burst(k ? crush * rnd() ** 1.4 : .002, .0012 + .004 * rnd(), 1500 + 2600 * rnd(), .6, (.3 + .5 * rnd()) * (.4 + .6 * sev), .0001); // bumper and trim snapping
  // what was hit, always short
  if (kind === STONE) { burst(0, .012, 1900, .6, .45 * (.5 + sev), .0002); for (let k = 0; k < 14 * sev; k++) burst(.08 + .6 * sev * rnd(), .003 + .005 * rnd(), 1400 + 2600 * rnd(), .9, .12 * rnd()); }
  if (kind === METAL) { burst(0, .02, 700, .8, .6 * (.5 + sev), .0002); burst(.004, .014, 1500, .8, .4 * (.5 + sev), .0002); }
  if (kind === WOOD) { burst(0, .03, 210, .9, 1.1 * (.5 + .5 * sev), .001); burst(.003, .008, 850, .8, .5, .0003); }
  if (leaf) for (let k = 0, n = Math.round(40 + 120 * sev); k < n; k++) burst((.12 + .4 * sev) * rnd() ** 1.3, .002 + .008 * rnd(), 1500 + 4500 * rnd(), .7, .2 * rnd());
  // lamp and window glass: a crack, then splinters falling
  if (v > 6 && !leaf) { burst(.012, .018, 5200, .6, .8 * sev, .0002); for (let k = 0, n = Math.round(30 + 90 * sev); k < n; k++) burst(.03 + (len / sr - .12) * rnd() ** 1.9, .0012 + .005 * rnd() ** 2, 3800 + 6500 * rnd(), 1.4, .34 * sev * rnd() ** 2.2, .0001); }
  let top = 1e-6; for (const x of out) top = Math.max(top, Math.abs(x)); const fade = Math.round(sr * .06); for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i] / top * (1.7 + 1.5 * sev)) * Math.min(1, (len - i) / fade); return out;
}
/** Two seconds of metal dragged along a wall, made to loop without a seam. */
export function scrape(sr: number, rnd = Math.random): Float32Array {
  const n = sr * 2 | 0, x = sr * .1 | 0, o = new Float32Array(n + x), modes: Mode[] = [[260, .008, 1], [560, .007, .9], [1050, .006, .85], [1900, .005, .7], [3100, .004, .5], [4600, .003, .3]]; let hold = 0, amp = 1; const src = new Float32Array(n + x);
  for (let i = 0; i < src.length; i++) { if (--hold <= 0) { hold = sr * (.002 + .02 * rnd() ** 2); amp = .15 + .85 * rnd() ** 2; } src[i] = (rnd() * 2 - 1) * amp; } // sticks and slips
  for (const [f, t, g] of modes) { const r = Math.exp(-6.9 / (t * sr)), c = 2 * r * Math.cos(2 * Math.PI * f / sr); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { const y = c * a - r * r * b + src[i] * g * (1 - r) * 3; o[i] += y; b = a; a = y; } }
  for (let i = 0; i < x; i++) o[i] = o[i] * Math.sqrt(i / x) + o[n + i] * Math.sqrt(1 - i / x); const y = o.slice(0, n); let top = 0; for (const q of y) top = Math.max(top, Math.abs(q)); return y.map(q => q / top);
}
