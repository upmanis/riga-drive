import type { Mood } from './renderer'; import type { Text } from './language'; import { clamp, mix, type V3 } from './math';
// Weather is one number, 0 to 1, from a clear sky to rain with fog. It changes the light that daytime.ts gives for the hour, so every weather works at every time of day.
type Stop = { name: Text; cloud: number; /** strength of direct sun */ sun: number; /** how far the sky has lost its own colours */ grey: number; /** brightness of the horizon against a clear one, and of the sky overhead against that horizon */ horizon: number; top: number; /** how far exposure and contrast have moved to those for flat light */ flat: number; /** added to the haze of the hour */ haze: number; wet: number };
/** Evenly spaced along the slider. Direct sun must be gone before the ground gets wet; only a drying street has both. */
const STOPS: Stop[] = [
  { name: 'Clear', cloud: .4, sun: 1, grey: 0, horizon: 1, top: .4, flat: 0, haze: 0, wet: 0 },
  { name: 'Bright cloud', cloud: .8, sun: .22, grey: .85, horizon: .9, top: .62, flat: .35, haze: .00015, wet: 0 },
  { name: 'Overcast', cloud: 1, sun: 0, grey: 1, horizon: .72, top: .9, flat: .85, haze: .0003, wet: .05 },
  { name: 'Rain', cloud: 1, sun: 0, grey: 1, horizon: .57, top: .68, flat: 1, haze: .00155, wet: 1 },
  { name: 'Rain and fog', cloud: 1, sun: 0, grey: 1, horizon: .57, top: .8, flat: 1, haze: .0065, wet: 1 },
];
/** From here on no sun comes through. The shadow maps then look straight up instead, and tell how much sky each spot sees, see `dome` in bounce.wgsl. */
const NO_SUN = .375;
const LAST = STOPS.length - 1, lum = (c: V3) => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
const at = (w: number, k: Exclude<keyof Stop, 'name'>) => { const x = clamp(w, 0, 1) * LAST, i = Math.min(LAST - 1, x | 0); return mix(STOPS[i][k], STOPS[i + 1][k], x - i); };
/** How wet this weather keeps the streets, 0 to 1. */
export const wetness = (w: number) => at(w, 'wet');
/** How hard it rains, 0 to 1: decides who opens an umbrella. */
export const rainfall = (w: number) => clamp((w - .6) / .15, 0, 1);
/** How much of the most rain falls, 0 to 1; it still grows when everybody has an umbrella up. */
const downpour = (w: number) => rainfall(w) * .6 + clamp((w - .75) / .25, 0, 1) * .4;
/** The light of an hour (daylight) in this weather, on streets that are `wet`. `fog`: the least haze there is, whatever the weather. */
export function inWeather(d: Mood, w: number, wet: number, fog = 0): Mood {
  const grey = at(w, 'grey'), flat = at(w, 'flat'), h = lum(d.horizon) * at(w, 'horizon'), z = h * at(w, 'top'), to = (c: V3, l: number, tint: V3): V3 => [mix(c[0], l * tint[0], grey), mix(c[1], l * tint[1], grey), mix(c[2], l * tint[2], grey)], g = lum(d.glow) * .1;
  return { ...d, name: wet > .35 && w < .4 ? 'After the rain' : STOPS[Math.round(clamp(w, 0, 1) * LAST)].name, sunI: d.sunI * (w > .25 ? .22 * clamp((NO_SUN - w) / (NO_SUN - .25), 0, 1) : at(w, 'sun')), cloud: at(w, 'cloud'), closed: clamp((w - .1) / .33, 0, 1), zenith: to(d.zenith, z, [.9, 1, 1.15]), horizon: to(d.horizon, h, [.95, 1, 1.06]), glow: to(d.glow, g, [1, 1, 1]), haze: Math.max(d.haze + at(w, 'haze'), fog), wet, rain: downpour(w), lit: mix(d.lit, Math.max(d.lit, .24), flat),
    dome: clamp((w - NO_SUN) / .065, 0, 1), exposure: d.exposure * (1.25 / d.exposure) ** flat, contrast: mix(d.contrast ?? 1.05, 1.24 - .14 * at(w, 'wet'), flat) /* above 1, as daytime.ts explains */, colour: mix(d.colour ?? 1.28, 1.12, flat), fill: mix(d.fill, 1.1, flat) };
}
const SPEED = 1 / 240 /* the whole slider in four minutes */, DRY = 1 / 240 /* a soaked street dries as slowly */, HOLD = 45, LIFT = .012 / 120 /* the thickest fog comes or goes in two minutes */;
/** The weather now, and its slow wandering from one kind to the next, or its way to the weather it is told to follow. */
export class Weather {
  at = 0; wet = 0; fog = 0; private led: { at: number; wet: number; fog: number } | null = null; private goal = 0; private rest = 20;
  /** Sets the weather at once; it stays for a while before it wanders on. `wet` leaves the streets wetter or drier than usual. */
  set(w: number, wet = wetness(w)) { this.at = this.goal = clamp(w, 0, 1); this.wet = wet; this.fog = 0; this.led = null; this.rest = HOLD; }
  /** Follows this weather in place of wandering: slowly, or at once. null: wanders again, after a while. */
  follow(led: { at: number; wet: number; fog: number } | null, atOnce = false) { if (led && atOnce) { this.set(led.at, Math.max(led.wet, wetness(led.at))); this.fog = led.fog; } this.led = led; this.goal = led ? led.at : this.at; this.rest = led ? 0 : HOLD; }
  /** Returns whether anything changed. */
  step(dt: number): boolean {
    const w = this.at, wet = this.wet, fog = this.fog, led = this.led;
    if (led && this.at === led.at) { /* arrived */ }
    else if (this.rest > 0) this.rest -= dt; else if (this.at === this.goal) { do this.goal = Math.random(); while (Math.abs(this.goal - this.at) < .25); }
    else { const left = this.goal - this.at, s = SPEED * dt; if (Math.abs(left) <= s) { this.at = this.goal; this.rest = 15 + Math.random() * 30; } else this.at += Math.sign(left) * s; }
    this.wet = Math.max(wetness(this.at), Math.min(led?.wet ?? 0, this.wet + DRY * dt), this.wet - DRY * dt); this.fog += clamp((led?.fog ?? 0) - fog, -LIFT * dt, LIFT * dt); return this.at !== w || this.wet !== wet || this.fog !== fog;
  }
}
