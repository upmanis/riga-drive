// The airfield inside the fence of the airport: which of its ground is paved, which is concrete and which is grass. data/airfield.json comes from tools/strip/trace-airfield.py.
// All of it counts as road for the game: no kerbs, no pavements, nothing planted, wheels roll everywhere. The grass is grass as well, so that it looks and grips like it.
// Used by tools/tile-ground.mjs and tools/fetch-terrain.mjs. The markings and everything that stands there: tools/streets/airfield.mjs.
import { readFileSync } from 'node:fs';
import { inPoly } from './geom.mjs';
export const AIRFIELD = JSON.parse(readFileSync(new URL('../data/airfield.json', import.meta.url)));
const ring = AIRFIELD.zone[0][0];
const BOX = [0, 1].flatMap(k => [Math.min(...ring.map(p => p[k])), Math.max(...ring.map(p => p[k]))]);
/** Does the rectangle from x, z with size w, h touch the airfield? */
export const nearAirfield = (x, z, w, h) => x < BOX[1] && x + w > BOX[0] && z < BOX[3] && z + h > BOX[2];
/** Fills three masks: the whole airfield, what of it is paved, and what of that is concrete. fill(mask, rings) as in the callers. */
export function paintAirfield(fill, zone, paved, concrete) {
  for (const p of AIRFIELD.zone) fill(zone, p);
  for (const p of AIRFIELD.paved) fill(paved, p);
  for (const p of AIRFIELD.concrete) fill(concrete, p);
}
/** Is a point on it? Nobody walks there, and no city car is parked there. */
export const onAirfield = ([x, z]) => nearAirfield(x, z, 0, 0) && inPoly(ring, x, z);
/** What the ground tells the shader about the airfield (src/scene/airfield.wgsl): vertices on it have this as their first extra number, below the .5 of streets under bridges. */
export const AIR_EXT = 0.25;
/** The distance to concrete is kept in the channel of the setts, 2 m lower: it stays below zero, so the game never takes it for setts. d: metres inside the concrete */
export const concreteCode = d => -2 + Math.max(-1.6, Math.min(1.6, d));
