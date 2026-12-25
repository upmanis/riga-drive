// Step 1: the ground of one tile. See tools/tile-ground.mjs. Its results are kept apart, so that the houses wait only for the masks and not for the look of the ground.
import { buildGround } from '../tile-ground.mjs';
export const run = job => ({ parts: buildGround(job), meta: {} });
