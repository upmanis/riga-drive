// What the player chooses with a key and the browser remembers: the quality of the picture, and other cars on the streets.
import { onLanguage, t as tr, type Text } from '../language';
import { clamp } from '../math';
import type { Renderer } from '../renderer';
import { choose, onSetting, setting } from '../settings';
import type { Traffic } from '../traffic';
import { $ } from './page';

const QUALITY: Text[] = ['Automatic', 'Sharp', 'Fast'];

/** Picture quality: how many pixels the finished picture has, and the range in which the drawn ones adapt to the speed of the computer. */
export class Quality {
  auto = true;
  private level = 0;
  private range = [0.8, 1.5];
  private next = performance.now() + 3000;

  constructor(private R: Renderer) {
    this.set(clamp(+(setting('quality') ?? 0) | 0, 0, 2));
    onLanguage(() => {
      $('quality').textContent = tr(QUALITY[this.level]);
    });
  }
  set(q: number) {
    const { R } = this,
      d = Math.min(devicePixelRatio || 1, 2);
    this.level = q;
    this.auto = q < 2;
    this.range = q === 1 ? [Math.min(1, d), d] : [0.8, Math.min(1.5, d)];
    R.out = q === 1 ? d : q === 0 ? Math.min(1.5, d) : 1;
    R.scale = q === 2 ? 0.8 : 1;
    $('quality').textContent = tr(QUALITY[q]);
    choose('quality', String(q));
  }
  turn() {
    this.set((this.level + 1) % 3);
  }
  /** Drawn pixels follow the speed of the graphics card; the finished picture keeps its size. t: the time in ms */
  adapt(t: number, fps: number) {
    const { R } = this;
    if (!this.auto || t <= this.next || !R.gpuMs) return;
    this.next = t + 1000;
    const [lo, hi] = this.range,
      up = Math.min(hi, R.scale + 0.1);
    if (fps < 54 && R.gpuMs > 12 && R.scale > lo) {
      R.scale = Math.max(lo, R.scale * Math.max(0.75, Math.min(0.93, Math.sqrt(13 / R.gpuMs))));
      R.gpuMs = 0;
    } else if (fps > 57 && R.scale < hi && R.gpuMs * (up / R.scale) ** 2 < 12) {
      R.scale = up;
      R.gpuMs = 0;
    }
  }
}

/** Key V: other cars on the streets, or none. Returns what turns the switch. */
export function carSwitch(traffic: Traffic) {
  const set = (on: boolean) => {
    traffic.hide(!on);
    $('cars').textContent = tr(on ? 'On' : 'Off');
    choose('cars', on ? '1' : '0');
  };
  if (setting('cars') === '0') set(false);
  onSetting('cars', v => set(v !== '0'));
  onLanguage(() => {
    $('cars').textContent = tr(traffic.hidden ? 'Off' : 'On');
  });
  return () => set(traffic.hidden);
}
