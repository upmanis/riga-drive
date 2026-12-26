import type { Mood } from './renderer'; import { clamp, mix, type V3 } from './math';
// The sun over Riga on a dry day in mid-May, on summer time: up at about 5, highest at about 13:20, down at about 21:35.
const RAD = Math.PI / 180, LAT = 56.95 * RAD, LON = 24.11, DECL = 19 * RAD, NOON = 13.35;
/** The moon of that day, some days before it is full: it is highest at 21:40, low in the south, and sets before the sun is up. */
const MOON = { decl: -9 * RAD, high: 21.7 };
/** Direction to the sun from its declination and hour angle; x is east, y up, z south. */
const direction = (decl: number, h: number): V3 => { const c = Math.cos(decl) * Math.cos(h); return [-Math.cos(decl) * Math.sin(h), Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * c, Math.sin(LAT) * c - Math.cos(LAT) * Math.sin(decl)]; };
export const sunAt = (hour: number) => direction(DECL, (hour - NOON) * Math.PI / 12);
/** The real sun over Riga at a moment (milliseconds since 1970), to about a hundredth of a degree: the short formula of the Astronomical Almanac. */
export function sunOn(ms: number): V3 {
  const d = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, l = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, tilt = 23.439 * RAD;
  return direction(Math.asin(Math.sin(tilt) * Math.sin(l)), ((18.697374558 + 24.06570982441908 * d) % 24 * 15 + LON) * RAD - Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)));
}
type Key = Pick<Mood, 'sunI' | 'sunCol' | 'zenith' | 'horizon' | 'haze' | 'glow' | 'lamps' | 'lit' | 'exposure' | 'colour'> & { /** height of the sun: sine of its angle above the horizon */ y: number; contrast: number; /** how much more of the light of the sky reaches the ground than the camera would show, as eyes used to the shade see it */ fill: number };
// Contrast stays above 1 because that also switches on automatic exposure (post.wgsl), which must not flip on and off while the clock moves.
const KEYS: Key[] = [
  { y: -.3, sunI: 0, sunCol: [7, 2.6, .9], zenith: [.006, .011, .024], horizon: [.03, .031, .04], haze: .0009, glow: [.012, .008, .006], lamps: 1, lit: .3, exposure: 2, contrast: 1.05, colour: 1.12, fill: 1.5 },
  { y: -.16, sunI: 0, sunCol: [7, 2.6, .9], zenith: [.012, .024, .066], horizon: [.06, .062, .1], haze: .0009, glow: [.1, .045, .03], lamps: 1, lit: .4, exposure: 1.8, contrast: 1.08, colour: 1.12, fill: 1.5 },
  { y: -.05, sunI: 0, sunCol: [7, 2.6, .9], zenith: [.045, .09, .22], horizon: [.24, .23, .32], haze: .0008, glow: [.7, .27, .11], lamps: .8, lit: .34, exposure: 1.6, contrast: 1.15, colour: 1.14, fill: 1.8 },
  { y: .02, sunI: 0, sunCol: [7, 2.6, .9], zenith: [.09, .18, .42], horizon: [.46, .44, .5], haze: .0006, glow: [1.2, .55, .22], lamps: 0, lit: .2, exposure: 1.1, contrast: 1.16, colour: 1.12, fill: 1.9 },
  { y: .16, sunI: 1, sunCol: [7, 4.5, 2.5], zenith: [.15, .32, .74], horizon: [.72, .8, .95], haze: .0004, glow: [1.2, .75, .4], lamps: 0, lit: .06, exposure: .56, contrast: 1.2, colour: 1.12, fill: 1.7 },
  { y: .4, sunI: 1, sunCol: [5.75, 4.9, 3.85], zenith: [.19, .44, 1.05], horizon: [1, 1.2, 1.48], haze: .00036, glow: [.65, .55, .42], lamps: 0, lit: .02, exposure: .5, contrast: 1.32, colour: 1.12, fill: 1.15 },
  { y: .66, sunI: 1, sunCol: [5.35, 4.8, 4.05], zenith: [.2, .47, 1.15], horizon: [1.05, 1.28, 1.6], haze: .00034, glow: [.5, .45, .36], lamps: 0, lit: .015, exposure: .47, contrast: 1.32, colour: 1.12, fill: 1 },
];
/** Clock text for an hour of the day, such as 18:30. */
export const clockText = (hour: number) => { const m = Math.round(hour * 60) % 1440; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** An hour from text such as 18:30 or 18.5; null when it is not a time of day. */
export function readClock(s: string | null): number | null { const q = /^(\d{1,2})(?::([0-5]\d)|(\.\d+))?$/.exec(s ?? ''); if (!q) return null; const h = +q[1] + +(q[2] ?? 0) / 60 + +(q[3] ?? 0); return h < 24 ? h : null; }
/** The light at any hour, 0 to 24, or under a given sun, in dry weather with a few clouds. */
export function daylight(hour: number, sun = sunAt(hour)): Mood {
  const y = clamp(sun[1], KEYS[0].y, KEYS[KEYS.length - 1].y); let k = 0; while (k < KEYS.length - 2 && y > KEYS[k + 1].y) k++;
  const a = KEYS[k], b = KEYS[k + 1], t = (y - a.y) / (b.y - a.y), n = (p: number, q: number) => mix(p, q, t), g = (p: number, q: number) => p * (q / p) ** t, c = (p: V3, q: V3): V3 => [g(p[0], q[0]), g(p[1], q[1]), g(p[2], q[2])]; // brightness changes by equal factors, as the eye sees it
  const horizon = c(a.horizon, b.horizon);
  return { name: 'Clear', sun, sunI: n(a.sunI, b.sunI), sunCol: c(a.sunCol, b.sunCol), shadow: 1, zenith: c(a.zenith, b.zenith), cloud: .4, horizon, haze: n(a.haze, b.haze), glow: c(a.glow, b.glow), stars: clamp((-.1 - sun[1]) / .12, 0, 1), moon: direction(MOON.decl, (hour - MOON.high) * Math.PI / 12.4), moonI: mix(2.2, .7, clamp((sun[1] + .1) * 5, 0, 1)), level: horizon[0] * .2126 + horizon[1] * .7152 + horizon[2] * .0722, closed: 0, wet: 0, rain: 0, lamps: n(a.lamps, b.lamps), lit: n(a.lit, b.lit), dome: 0, exposure: g(a.exposure, b.exposure), contrast: n(a.contrast, b.contrast), colour: n(a.colour ?? 1, b.colour ?? 1), fill: n(a.fill, b.fill) };
}
