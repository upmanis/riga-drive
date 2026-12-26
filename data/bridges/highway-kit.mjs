// What the bridges of the main road to the airport have in common: decks from salu-ramps/ramps.mjs, and guard rails beside the lanes. Used by ulmana-railway,
// ulmana-marupite, airport-road, jurkalnes, tornakalna and brivzemnieka.
import { KERB } from '../../tools/shared.mjs';
import { inRing } from '../../tools/bridges.mjs';
import { guardRail } from '../../tools/streets/guardrail.mjs';
import { farRamps, ramps } from './salu-ramps/ramps.mjs';

/** Guard rails beside a street on a deck. rails: [way, metres to the right of its middle, side of the street seen from the rail: 1 right, -1 left, 0 both, metres it stands over the road] */
export function railsOn(ctx, rails) {
  for (const [id, d, side, raise = 0.1] of rails) {
    const A = ctx.axis(ctx.way(id));
    const line = [];
    const n = Math.max(1, Math.round(A.L / 4));
    for (let k = 0; k <= n; k++) {
      const p = A.at((A.L * k) / n, d);
      if (ctx.rings.some(r => inRing(r, ...p) > 0.1)) line.push(p);
    }
    const height = (x, z) => ctx.top(x, z) - KERB;
    const solid = (a, b) => ctx.solid(a, b, 1, 1, height((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 0.75);
    guardRail({ mesh: ctx.mesh, own: ctx.own, solid, height }, line, { side, raise });
  }
}

/** A model from the specs of ramps.mjs and the guard rails on it. */
export const viaduct = (specs, rails = []) => ({
  soffit: false,
  sides: false,
  rails: false,
  build(ctx) {
    ramps(ctx, specs);
    railsOn(ctx, rails);
  },
  far: ctx => farRamps(ctx, specs),
});
