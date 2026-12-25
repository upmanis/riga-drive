// The nearest parked cars are drawn like the cars in traffic, with a cabin behind clear windows. All others stay the simple models of
// the city, whose glass is dark; from further off the difference hardly shows.
import type { ParkedCar } from '../parked';
import type { Renderer } from '../renderer';
import type { Traffic, Vehicle } from '../traffic';
import type { World } from '../world';

/** at most; the renderer has room for them, see CARS in render/types.ts */
const MOST = 16;
/** metres from the camera at which one changes, and at which it changes back */
const NEAR = 24,
  FAR = 29;

export class NearCars {
  private shown = new Map<ParkedCar, Vehicle>();
  private at = [1e9, 1e9];
  constructor(
    private world: World,
    private traffic: Traffic,
    private R: Pick<Renderer, 'move'>,
  ) {}
  /** once per picture, before Traffic.view */
  show(x: number, z: number) {
    const { parked } = this.world,
      far = (c: ParkedCar) => Math.hypot(c.x - x, c.z - z);
    for (const c of this.shown.keys()) if (!parked.has(c)) this.shown.delete(c); // taken by the player, or its tile is gone
    if (Math.hypot(x - this.at[0], z - this.at[1]) > 0.5 || !this.shown.size) {
      this.at = [x, z];
      const near = parked
        .near(x, z, FAR)
        .filter(c => c.id in this.traffic.doors && far(c) < (this.shown.has(c) ? FAR : NEAR) && this.traffic.ready(c.x, c.z, 4))
        .sort((a, b) => far(a) - far(b) - (this.shown.has(a) ? 2 : 0) + (this.shown.has(b) ? 2 : 0))
        .slice(0, MOST);
      for (const c of this.shown.keys())
        if (!near.includes(c)) {
          this.shown.delete(c);
          this.R.move(c.tile, c.n, c.home, [c.x, c.y + 0.7, c.z], 3);
        }
      for (const c of near)
        if (!this.shown.has(c)) {
          this.shown.set(c, this.traffic.still(c.id, c.paint, c.x, c.z, c.yaw, c.y));
          this.R.move(c.tile, c.n, Array(12).fill(0), [c.x, c.y + 0.7, c.z], 0);
        }
    }
    this.traffic.shows = [...this.shown.values()];
  }
}
