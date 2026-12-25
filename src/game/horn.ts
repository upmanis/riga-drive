// The key H and its button on touch screens: the horn of an ordinary car, or the lamps and the siren of a police car the player has taken.
import type { Car } from '../car';
import type { Player } from '../player';
import type { Traffic } from '../traffic';

/** a short press is still heard this long, ms */
const SHORT = 220;

export class Horn {
  private until = 0;

  constructor(
    private car: Car,
    private player: Player,
    private traffic: Traffic,
    private held: () => boolean,
  ) {}
  /** What H does now; nothing on foot and on a bicycle. */
  get kind() {
    if (!this.player.driving || this.car.cycle) return 'none';
    return this.car.profile.id === 'superb' ? 'police' : 'beep';
  }
  /** once per press */
  press() {
    if (this.kind === 'police') this.traffic.alarm = !this.traffic.alarm;
    if (this.kind === 'beep') this.until = performance.now() + SHORT;
  }
  get beeps() {
    return this.kind === 'beep' && (this.held() || performance.now() < this.until);
  }
  /** Which of the two the page offers, see .h and .p in index.html, and whether the siren is on. */
  show() {
    const { kind } = this,
      d = document.body.dataset,
      on = String(this.traffic.siren);
    if (d.horn !== kind) d.horn = kind;
    if (d.alarm === on) return;
    d.alarm = on;
    document.getElementById('alarm')!.setAttribute('aria-pressed', on);
  }
}
