import { clamp } from './math'; import type { Text } from './language';
// Riga as it is at this moment: its clock from the computer's own, its weather from Open-Meteo (open-meteo.com, no key needed, CC BY 4.0). Nothing is asked of that server until real time is switched on.
const URL = 'https://api.open-meteo.com/v1/forecast?latitude=56.95&longitude=24.11&current=weather_code,cloud_cover,precipitation,visibility,temperature_2m&minutely_15=precipitation&past_minutely_15=3&forecast_minutely_15=1&timezone=Europe%2FRiga';
const FRESH = 15 * 60e3 /* the server has new values this often */, AGAIN = 60e3, STALE = 2 * 3600e3;
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Riga', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });
/** The hour in Riga, 0 to 24, wherever the player is. */
export function rigaHour(ms: number): number { const p = CLOCK.formatToParts(ms), n = (k: string) => +p.find(q => q.type === k)!.value; return n('hour') + n('minute') / 60 + n('second') / 3600; }
/** at, wet: as in weather.ts; fog: haze that belongs to how far one can see; name: what that scale has no word for */
export type Report = { at: number; wet: number; fog: number; name: Text | null; degrees: number };
type Answer = { current: { interval: number; weather_code: number; cloud_cover: number; precipitation: number; visibility: number | null; temperature_2m: number }; minutely_15?: { precipitation?: (number | null)[] } };
/** What the server says (weather_code is the WMO's), put on the game's scale from clear to rain. Snow is not drawn: it gives a grey sky, short sight and damp streets. */
export function readReport({ current: c, minutely_15: past }: Answer): Report {
  const code = c.weather_code, snow = code >= 71 && code <= 77 || code === 85 || code === 86, fog = code === 45 || code === 48, rain = code >= 51 && !snow, rate = c.precipitation * 3600 / (c.interval || 900) /* mm an hour */, cover = c.cloud_cover / 100;
  if (![code, cover, rate, c.temperature_2m].every(Number.isFinite)) throw new Error('Weather data is not valid');
  // up to .87: from there on the scale has fog, which here comes from the measured sight
  const at = rain ? .65 + .1 * clamp(rate / 2, 0, 1) + .12 * clamp((rate - 2) / 8, 0, 1) : snow || fog ? .5 : cover < .7 ? .25 * clamp((cover - .25) / .45, 0, 1) : .25 + .25 * (cover - .7) / .3;
  const fell = (past?.precipitation ?? []).reduce<number>((s, v) => s + (v ?? 0), 0);
  return { at, wet: snow ? .4 : clamp(fell / .4, 0, 1) * .85, fog: Math.min(.012, 3.9 / Math.max(c.visibility ?? 2e4, 100)) /* 3.9 / distance: where contrast has fallen to 2 % */, name: fog ? 'Fog' : snow ? 'Snow' : null, degrees: Math.round(c.temperature_2m) || 0 };
}
/** Keeps the report up to date while real time is on. */
export class Live {
  on = false; report: Report | null = null; /** the last try brought nothing, and what there was is too old */ failed = false; private due = 0; private got = 0; private busy = false;
  constructor(private news: () => void) {}
  /** Call it often: it asks the server only when that is due. */
  async poll() {
    if (!this.on || this.busy || Date.now() < this.due) return; this.busy = true;
    try { const r = await fetch(URL, { signal: AbortSignal.timeout(15e3), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error(`Weather data (${r.status})`); this.report = readReport(await r.json()); this.got = Date.now(); this.due = this.got + FRESH; this.failed = false; }
    catch (e) { console.warn((e as Error).message); this.due = Date.now() + AGAIN; if (Date.now() - this.got > STALE) { this.report = null; this.failed = true; } }
    this.busy = false; if (this.on) this.news();
  }
}
