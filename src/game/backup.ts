// More police cars than the one that is always about: out of sight of the player they take the places of ordinary cars, and give them back
// afterwards. So there are never more cars than the renderer has room for.
import type { Traffic, Vehicle } from '../traffic';
import type { World } from '../world';

/** a car this far off is too small for its going to be noticed, m */
const SMALL = 200;

export class Backup {
  constructor(
    private W: World,
    private traffic: Traffic,
  ) {}
  /** Another police car, not yet on the streets. Null: no car is out of sight now, or there are no police cars. */
  call(): Vehicle | null {
    const { traffic } = this,
      police = traffic.cars.find(c => c.spec.id === 'superb')?.spec,
      free = traffic.cars.filter(c => !c.spec.cycle && c.spec !== police && !c.held && !c.pilot && this.unseen(c));
    // rather one that is not on the streets at all
    const c = free.find(o => o.off) ?? free.at(-1);
    return police && c ? traffic.trade(c, police) : null;
  }
  /** The ordinary cars come back, one at a time. */
  dismiss() {
    const c = this.traffic.cars.find(o => this.traffic.extra(o) && !o.held && !o.pilot && !o.driverless && this.unseen(o));
    if (c) this.traffic.trade(c);
  }
  /** The picture is dark, or the player is somewhere else: this police car is gone at once. */
  clear(c: Vehicle) {
    if (this.traffic.extra(c)) this.traffic.trade(c);
    else if (this.traffic.cars.includes(c)) this.traffic.place(c);
  }
  unseen(c: Vehicle) {
    if (c.off) return true;
    const p = this.traffic.focus,
      dx = c.x - p.x,
      dz = c.z - p.z,
      d = Math.hypot(dx, dz);
    return d > SMALL || (d > 30 && this.W.ray(p.x, p.z, dx / d, dz / d, d, p.y) < d - 6);
  }
}
