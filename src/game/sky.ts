// The light of the game. It follows from two things: the hour, which the player sets, and the weather, which also wanders by itself; or both from Riga as it is now (live.ts).
import { clockText, daylight, readClock, sunOn } from '../daytime';
import { onLanguage, t as tr } from '../language';
import { Live, rigaHour } from '../live';
import { clamp } from '../math';
import type { Mood, Renderer } from '../renderer';
import { choose, onSetting, setting } from '../settings';
import { Weather, inWeather } from '../weather';
import { $ } from './page';

/** Key T and ?mood=0..5: the hour, the weather (weather.ts) and, where it differs from what that weather brings, how wet the streets are */
const MOODS: [hour: number, weather: number, wet?: number][] = [
  [19, 0.08, 0.85],
  [15.5, 0.75],
  [20.75, 0.7],
  [23.5, 0.75],
  [8, 0],
  [14, 0.25],
];

type Light = [hour: number, weather: number, wet: number];
/** As the setting `light` has it: the minute of the day, then the weather and how wet the streets are, both in hundredths; worker/settings.ts checks it. */
const write = ([hour, weather, wet]: Light) => [Math.round(hour * 60) % 1440, Math.round(weather * 100), Math.round(wet * 100)].join();
const read = (s: string | null): Light | null => {
  const [minute, weather, wet] = (s ?? '').split(',').map(Number);
  if (![minute, weather, wet].every(Number.isFinite)) return null;
  return [clamp(minute, 0, 1439) / 60, clamp(weather / 100, 0, 1), clamp(wet / 100, 0, 1)];
};

export class Sky {
  hour = 0;
  light!: Mood;
  readonly weather = new Weather();
  readonly live: Live;
  private mood: number;
  private stale = 0;
  /** what the player had set before the switch went to live */ private mine: Light = [0, 0, 0];
  /** what the player set last, without where the weather has wandered since; this is what is saved */ private own: Light;
  private arrived = false;
  private dial = $<HTMLInputElement>('time');
  private vane = $<HTMLInputElement>('weather');

  constructor(
    private R: Renderer,
    asks: URLSearchParams,
  ) {
    this.live = new Live(() => {
      if (this.live.report) {
        this.weather.follow(this.live.report, !this.arrived);
        this.arrived = true;
      }
      this.relight(this.arrived);
    });
    this.mood = clamp(+(asks.get('mood') ?? 4) | 0, 0, 5);
    this.setMood(this.mood);
    // ?time=18:30&weather=75
    const h = readClock(asks.get('time')),
      w = asks.get('weather');
    if (h !== null) this.setTime(h);
    if (w !== null && isFinite(+w)) this.setWeather(+w / 100);
    // ?live=1, or as it was left last time
    const asked = ['mood', 'time', 'weather', 'live'].some(k => asks.has(k));
    this.own = this.now();
    if (!asked) this.bringBack(setting('light'));
    if (asks.get('live') === '1' || (setting('sky') === 'live' && !asked)) this.setLive(true);
    onSetting('sky', v => {
      if (!asked) this.setLive(v === 'live');
    });
    onSetting('light', v => {
      if (!asked) this.bringBack(v);
    });
    this.dial.addEventListener('input', () => {
      this.byHand(() => this.setTime(+this.dial.value / 60, true), true);
    });
    this.vane.addEventListener('input', () => {
      this.byHand(() => this.setWeather(+this.vane.value / 100, true));
    });
    for (const s of document.querySelectorAll<HTMLInputElement>('#source input'))
      s.addEventListener('change', () => {
        this.setLive(s.value === 'live');
        s.blur();
      });
    for (const s of [this.dial, this.vane]) s.addEventListener('change', () => s.blur()); // the arrow keys belong to the car
    onLanguage(() => this.relight(true));
  }

  relight(smooth = false) {
    const { live, weather } = this;
    this.stale = 0;
    const now = Date.now();
    if (live.on) this.hour = rigaHour(now);
    this.light = inWeather(live.on ? daylight(this.hour, sunOn(now)) : daylight(this.hour), weather.at, weather.wet, weather.fog);
    if (live.on && live.report?.name) this.light.name = live.report.name;
    this.R.setMood(this.light, smooth);
    $('clock').textContent = clockText(live.on ? Math.floor(this.hour * 60 + 1e-6) / 60 : this.hour);
    $('reporttext').textContent = live.failed
      ? tr('No weather data')
      : tr('Riga now') + (live.report ? ` ${String(live.report.degrees).replace('-', '−')} °C` : '');
    this.dial.value = String(Math.round(this.hour * 60) % 1440);
    this.dial.setAttribute('aria-valuetext', clockText(this.hour));
    $('mood').textContent = tr(this.light.name);
    this.vane.value = String(weather.at * 100);
    this.vane.setAttribute('aria-valuetext', tr(this.light.name));
  }

  /** The switch above the sliders. Custom brings back what the player had set, except when a key changes the time or the weather (stay): that goes on from what is there now. */
  setLive(on: boolean, stay = false) {
    const { live, weather } = this;
    if (on === live.on) return;
    live.on = on;
    $('light').classList.toggle('live', on);
    $('report').hidden = !on;
    document.querySelector<HTMLInputElement>(`#source [value=${on ? 'live' : 'custom'}]`)!.checked = true;
    choose('sky', on ? 'live' : 'custom');
    if (on) {
      this.mine = [this.hour, weather.at, weather.wet];
      this.arrived = !!live.report;
      if (live.report) weather.follow(live.report, true);
      live.poll();
    } else if (stay) weather.follow(null);
    else {
      this.hour = this.mine[0];
      weather.set(this.mine[1], this.mine[2]);
    }
    this.relight();
  }
  setMood(i: number) {
    this.setLive(false, true);
    this.mood = i;
    const [h, w, wet] = MOODS[i];
    this.hour = h;
    this.weather.set(w, wet);
    this.relight();
  }
  /** The time and weather the player had set, now or for when they switch from live to custom. */
  private bringBack(saved: string | null) {
    const light = read(saved);
    if (!light) return;
    this.mine = this.own = light;
    if (this.live.on) return;
    this.hour = light[0];
    this.weather.set(light[1], light[2]);
    this.relight();
  }
  private now(): Light {
    return [this.hour, this.weather.at, this.weather.wet];
  }
  /**
   * The player changes the light, which also chooses custom over live. What they set is there again at the next visit. timeOnly: the weather
   * they had set stays saved, unless they come from live and go on with the weather from there.
   */
  private byHand(change: () => void, timeOnly = false) {
    const { on } = this.live;
    choose('sky', 'custom', true);
    change();
    this.own = timeOnly && !on ? [this.hour, this.own[1], this.own[2]] : this.now();
    choose('light', write(this.own), true);
  }
  nextMood() {
    this.byHand(() => this.setMood((this.mood + 1) % 6));
  }
  /** the keys [ and ] */
  turnTime(by: number) {
    this.byHand(() => this.setTime(this.hour + by, true), true);
  }
  setTime(h: number, smooth = false) {
    this.setLive(false, true);
    this.hour = ((h % 24) + 24) % 24;
    this.relight(smooth);
  }
  setWeather(w: number, smooth = false) {
    this.setLive(false, true);
    this.weather.set(w);
    this.relight(smooth);
  }

  step(dt: number) {
    this.stale += +this.weather.step(dt) * dt;
    if (this.live.on) {
      this.live.poll();
      if (Math.abs(rigaHour(Date.now()) - this.hour) > 1 / 720) this.relight(true); /* every five seconds */
    }
    if (this.stale > 0.25) this.relight(true); /* the sky is drawn anew each time, so not in every picture */
  }
}
