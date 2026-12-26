import type { Crowd } from './crowd';
import { GUARDS, OWN } from './people';
import type { World } from './world';

/** The honour guard at the Freedom Monument: two soldiers of the Staff Battalion, on rubber mats before the corners of its base, looking at the Old Town.
 *  Places and dress follow open photographs, see data/photo-credits.json. They only breathe; the terrace is closed to cars and people (tools/streets/furniture.mjs). */

/** how the monument is turned, as in tools/streets/furniture.mjs */ const YAW = -0.711;
/** height of the terrace above the street, as in tools/monument.mjs */ const TERRACE = 0.45;
/** to the side of the middle of the monument and before it, m; its base is 5.3 m wide and deep to each side, the terrace ends at 9.6 m */
const SIDE = 4.4,
  AHEAD = 7.7;
/** thickness of the mat, see human/guard.ts */ const MAT = 0.014;
/** they are at least 1.82 m tall, and those on post together are equally tall */ export const GUARD_SCALE = 1.06;
/** metres from the player at which they come and go */ const NEAR = 140,
  FAR = 150;
/** At attention, a row for `figure` in body.ts: heels together, the left hand at the seam, the right one round the rifle that stands beside the foot. */
export const POST = [
  ...[0, 0.927, 0, 0, 0, 0],
  ...[0.066, 0.085, 0, 0],
  ...[-0.066, 0.085, 0, 0],
  ...[0.243, 0.872, 0.03],
  ...[-0.262, 0.872, 0.085],
  ...[0, 0.12, 0, 0, 0.35, 1],
];

export class Guards {
  constructor(
    private world: World,
    private crowd: Crowd,
  ) {}
  /** Once for each picture. */
  stand() {
    const { world, crowd } = this,
      { focus, folk } = crowd,
      mid = world.head.monument,
      C = Math.cos(YAW),
      S = Math.sin(YAW),
      at = (x: number, z: number) => [mid[0] + C * x + S * z, mid[1] - S * x + C * z];
    for (let k = 0; k < GUARDS; k++) {
      const p = folk[OWN - GUARDS + k],
        [x, z] = at(k ? -SIDE : SIDE, AHEAD);
      if (Math.hypot(x - focus.x, z - focus.z) > (p.here ? FAR : NEAR) || !world.here(x, z)) {
        p.here = p.mine = false;
        continue;
      }
      if (p.here) continue;
      crowd.appear(p, x, z, YAW, undefined, false, true);
      const [a, b] = at(0, 15); // the street, on which the monument is set down
      p.y = world.groundH(a, b) + TERRACE + MAT * GUARD_SCALE;
      p.scale = GUARD_SCALE;
      p.girth = 1;
      p.umbrella = true; // the rifle takes its place
      p.act = { kind: 'free', t: 0, row: POST };
    }
  }
}
