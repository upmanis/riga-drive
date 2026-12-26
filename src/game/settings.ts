// What the player chooses with a key or in the menu and finds again at the next visit, and the quality of the picture.
import { onLanguage, t as tr, type Text } from '../language';
import { clamp } from '../math';
import type { Renderer } from '../renderer';
import { choose, onSetting, setting, type Shared } from '../settings';
import { $ } from './page';

const QUALITY: Text[] = ['Automatic', 'Sharp', 'Fast'];

/**
 * A choice among the numbers from 0 to count - 1. apply runs now, after each choice, and when the account brings another one.
 * asked: what the address says instead; it is not saved.
 */
export function kept(k: Shared, first: number, count: number, apply: (v: number) => void, asked: string | null = null) {
  const read = (v: string | null) => clamp(+(v ?? first) | 0, 0, count - 1);
  let now = read(asked ?? setting(k));
  const take = (v: number) => apply((now = v)),
    set = (v: number) => {
      take(v);
      choose(k, String(v), true);
    };
  take(now);
  onSetting(k, v => {
    if (asked === null) take(read(v));
  });
  return { now: () => now, set, turn: () => set((now + 1) % count) };
}

/** A choice between off and on that also has a box in the menu: touch screens have no keys for it. */
export function switched(k: 'chase' | 'sound' | 'stats', first: boolean, apply: (on: boolean) => void, asked: string | null = null) {
  const box = $<HTMLInputElement>(`menu${k}`),
    choice = kept(
      k,
      +first,
      2,
      v => {
        box.checked = !!v;
        apply(!!v);
      },
      asked,
    );
  box.addEventListener('change', () => choice.set(+box.checked));
  return choice;
}

/** Picture quality: how many pixels the finished picture has, and the range in which the drawn ones adapt to the speed of the computer. */
export class Quality {
  auto = true;
  private level = 0;
  private range = [0.8, 1.5];
  private next = performance.now() + 3000;
  /** the next one, key Q */
  readonly turn: () => void;

  constructor(private R: Renderer) {
    this.turn = kept('quality', 0, 3, q => this.set(q)).turn;
    $('menuquality').addEventListener('click', this.turn);
    onLanguage(() => this.name());
  }
  private set(q: number) {
    const { R } = this,
      d = Math.min(devicePixelRatio || 1, 2);
    this.level = q;
    this.auto = q < 2;
    this.range = q === 1 ? [Math.min(1, d), d] : [0.8, Math.min(1.5, d)];
    R.out = q === 1 ? d : q === 0 ? Math.min(1.5, d) : 1;
    R.scale = q === 2 ? 0.8 : 1;
    this.name();
  }
  private name() {
    for (const id of ['quality', 'menuquality']) $(id).textContent = tr(QUALITY[this.level]);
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
