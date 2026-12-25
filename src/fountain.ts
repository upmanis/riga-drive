// The fountain in front of the Riga Congress Centre: what its shader has to know, from the same measurements as its granite (tools/streets/fountain.mjs).
import plan from './fountain.json';
import type { V3 } from './math';

/** drops of the tall jet in the middle, of each small one, and of the water that runs over the edges */
const TALL = 2400,
  EACH = 64,
  SPILL = 900;
/** metres from which it is drawn */
const SEEN = 320;
/** level of the pool, as in data/terrain.json */
const POOL = 5.69;

const jets = plan.tiers.reduce((n, t) => n + t.jets * 8, 0);
export const WATER_DROPS = TALL + jets * EACH + SPILL;

const num = (v: number) => v.toFixed(4);
/** the measurements as constants for fountain.wgsl */
export const fountainPlan = () =>
  [
    `const JETS_AT = vec3f(${[...plan.middle, (plan.corner * Math.PI) / 180].map(num).join()});`,
    `const TIERS = ${plan.tiers.length}u;`,
    `const TIER = array<vec4f, ${plan.tiers.length}>(${plan.tiers.map(t => `vec4f(${[t.r, t.top, t.jets, t.high].map(num).join()})`).join()});`,
    `const POOL = ${num(POOL)}; const INSET = ${num(plan.inset)}; const TALL = ${num(plan.tall)};`,
    `const TALL_DROPS = ${TALL}u; const JET_DROPS = ${EACH}u; const JETS = ${jets}u;`,
  ].join('\n');

/** Is the camera close enough to see the water? */
export const fountainSeen = (eye: V3) => Math.hypot(eye[0] - plan.middle[0], eye[2] - plan.middle[1]) < SEEN;
