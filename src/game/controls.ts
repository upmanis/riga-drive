// Keys, the buttons on a touch screen, and the gamepad.
import type { Input } from '../car';
import { clamp } from '../math';
import { TouchKeys } from '../touch';
import { $ } from './page';

const pad = () => navigator.getGamepads?.().find(g => g?.connected);

export class Controls {
  readonly keys = new Set<string>();
  private touch: TouchKeys;
  private pads = false;

  /** wake: any touch of the page, before which browsers allow no sound. actions: what a key does once per press, by its code; C, E and H have buttons on touch screens too */
  constructor(
    wake: () => void,
    private actions: Record<string, (e?: KeyboardEvent) => void>,
  ) {
    this.touch = new TouchKeys($('touch'), wake, c => {
      if (c === 'KeyC' || c === 'KeyE' || c === 'KeyH') actions[c]();
    });
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey) return;
      if ((e.target as Element).closest?.('#source') && /^(Arrow|Space)/.test(e.code)) return; /* they work the switch while it has the focus */
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        wake();
        actions[e.code]?.(e);
      }
      this.keys.add(e.code);
    });
    for (const k of ['pointerup', 'touchend', 'click']) addEventListener(k, wake); // anywhere on the page; browsers differ in which of these allows sound
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    addEventListener('handsoff', () => this.clear()); // a menu has opened, see account.ts
  }
  clear() {
    this.keys.clear();
    this.touch.clear();
  }
  /** is this key, or its button on a touch screen, held down? */
  down(code: string) {
    return this.keys.has(code) || this.touch.has(code);
  }
  private held(...c: string[]) {
    return +c.some(q => this.down(q));
  }
  /** gamepad Y, once per press: in or out */
  poll() {
    const y = !!pad()?.buttons[3]?.pressed;
    if (y && !this.pads) this.actions.KeyE();
    this.pads = y;
  }
  /** which way the player wants to walk */
  walk() {
    const p = pad(),
      dead = (v = 0) => (Math.abs(v) > 0.15 ? v : 0);
    return {
      right: clamp(this.held('KeyD', 'ArrowRight') - this.held('KeyA', 'ArrowLeft') + dead(p?.axes[0]), -1, 1),
      ahead: clamp(this.held('KeyW', 'ArrowUp') - this.held('KeyS', 'ArrowDown') - dead(p?.axes[1]), -1, 1),
      run: !!this.held('ShiftLeft', 'ShiftRight', 'Space') || !!p?.buttons[0]?.pressed,
    };
  }
  drive(): Input {
    const p = pad(),
      ax = p ? p.axes[0] : 0;
    return {
      throttle: Math.max(this.held('KeyW', 'ArrowUp'), p?.buttons[7]?.value ?? 0),
      brake: Math.max(this.held('KeyS', 'ArrowDown'), p?.buttons[6]?.value ?? 0),
      steer: clamp(this.held('KeyA', 'ArrowLeft') - this.held('KeyD', 'ArrowRight') - (Math.abs(ax) > 0.12 ? ax : 0), -1, 1),
      hand: !!this.held('Space') || !!p?.buttons[0]?.pressed,
    };
  }
}
