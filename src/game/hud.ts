// The numbers and hints over the picture: speed, gear, pictures per second, the measurements of key F, and whether a car can be entered.
import type { Car } from '../car';
import { language, t as tr } from '../language';
import { mix } from '../math';
import type { Player } from '../player';
import type { Renderer } from '../renderer';
import { $ } from './page';

const dec = (v: number) => v.toLocaleString(language(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export class Hud {
  /** smoothed, for the quality of the picture */ fps = 60;
  private stats = false;
  private count = 0;
  private since = performance.now();

  constructor(
    private car: Car,
    private player: Player,
    private R: Renderer,
  ) {}
  turnStats() {
    this.stats = !this.stats;
    $('stats').hidden = !this.stats;
  }
  /** the game stood still until t */
  rest(t: number) {
    this.since = t;
    this.count = 0;
  }
  /** One more picture at t, raw seconds after the last one. The rate shown: pictures counted over half a second. */
  tick(t: number, raw: number) {
    this.fps = mix(this.fps, 1 / raw, 0.05);
    this.count++;
    if (t - this.since >= 500) {
      $('fps').textContent = String(Math.round((this.count * 1000) / (t - this.since)));
      this.rest(t);
    }
  }
  show() {
    const { car, player, R } = this,
      t = player.mode === 'foot' ? player.target : null,
      h = $('hint');
    if (h.hidden !== !t) h.hidden = !t;
    if (t) {
      const what = t.bike ? (t.bike.lies ? 'Pick up the bicycle' : t.driver ? 'Take his bicycle' : 'Take the bicycle') : t.driver ? 'Take this car' : 'Get in';
      const text = tr(what);
      if ($('hinttext').textContent !== text) $('hinttext').textContent = text;
    }
    $('speed').textContent = String(Math.round(Math.abs(car.speed) * 3.6));
    $('gear').textContent = car.cycle
      ? ''
      : car.reversing || car.speed < -0.5
        ? 'R'
        : Math.abs(car.speed) < 0.3
          ? 'N'
          : ['corolla', 'bolt', 'model3'].includes(car.profile.id)
            ? 'D' /* no steps between gears */
            : String(car.gear);
    if (this.stats)
      $('stats').textContent =
        `GPU ${R.gpuMs ? dec(R.gpuMs) + ' ms' : tr('n/a')} · ${R.w}×${R.h} · ${dec(R.tris / 1e6)}${tr('M triangles')} · ${R.draws} ${tr('draws')}`;
  }
}
