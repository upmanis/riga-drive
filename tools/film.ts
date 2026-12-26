// Somebody on foot who is steered for a while, on a piece of ground of their own: for tools/draw-people.mjs (act: film) and tools/check-afoot.mjs.
import { ME } from '../src/body';
import { Car } from '../src/car';
import { Crowd } from '../src/crowd';
import { Walker } from '../src/walker';

/** what is done: for so many seconds, to the right and ahead as with the keys, whether running, and where the camera looks, rad */
export type Leg = [sec: number, right: number, ahead: number, run?: number, look?: number];
/** a kerb: from this z on the ground is that much higher, and at every further metre again if there are `steps` */
export interface Ground {
  kerb?: [z: number, high: number, steps?: number];
}
const DT = 1 / 120;

/** The player does all of this; `each` is called for every picture, 60 a second, and may end it with true. */
export function film(legs: Leg[], ground: Ground = {}, each?: (t: number, walker: Walker, crowd: Crowd) => boolean | void) {
  const [edge, high, steps] = ground.kerb ?? [1e9, 0, 0],
    world = {
      head: { origin: [-5000, -5000], size: [10000, 10000], spawn: { x: 0, z: 0, yaw: 0 } },
      segs: [],
      circles: [],
      kinds: {},
      streets: { near: () => undefined },
      near: () => new Set(),
      groundH: (_x: number, z: number) => (z < edge ? 0 : high * Math.min(1 + Math.floor((z - edge) / 0.32), steps || 1)),
      field: () => -1,
      here: () => true,
      solid: (x: number, z: number) => [x, z],
      ray: () => 50,
    } as never;
  const car = Object.assign(new Car(world), { x: 500, z: 500 }),
    crowd = new Crowd(world, car, false),
    walker = new Walker(world, crowd, () => []);
  crowd.focus = walker as never;
  crowd.appear(crowd.me, 0, 0, 0, 0);
  if (crowd.me.variant !== ME) throw new Error('The player is somebody else');
  let k = 0;
  const go = ([sec, right, ahead, run = 0, look = 0]: Leg) => {
    const s = Math.sin(look),
      c = Math.cos(look),
      l = Math.max(1, Math.hypot(right, ahead));
    for (let n = Math.round(sec / DT); n > 0; n--) {
      walker.look = look;
      walker.step(DT, (s * ahead - c * right) / l, (c * ahead + s * right) / l, !!run, walker.pace(!!run));
      crowd.step();
      if (++k % 2) continue;
      crowd.frame(DT * 2, [0, 2, -10], [0, 2, 0], 14, 0);
      if (each?.(k * DT, walker, crowd)) return true;
    }
    return false;
  };
  legs.some(go);
  return { walker, crowd };
}
