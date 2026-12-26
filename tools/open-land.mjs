// The land beside the strip to the airport: grass and woods, and invented houses only where there are houses in truth. data/strip-around.json comes from
// tools/strip/ground/around.py: 0 open, 1 town, 2 wood, in squares. Beside the old city everything is town, as before.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PLACE } from './places.mjs';

const { x: X, z: Z, size, w, h, cells } = JSON.parse(readFileSync(new URL('../data/strip-around.json', import.meta.url)));
const CELLS = inflateSync(Buffer.from(cells, 'base64'));
const away = ([a, b, c, d], x, z) => Math.hypot(Math.max(a - x, 0, x - a - c), Math.max(b - z, 0, z - b - d));
const [CITY, ...STRIP] = PLACE.boxes;
const clamp = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v)));
function besideStrip(x, z) {
  const city = away(CITY, x, z);
  return STRIP.some(b => away(b, x, z) < city);
}
/** 0 open, 1 town, 2 wood */
export function landAt(x, z) {
  if (!besideStrip(x, z)) return 1;
  return CELLS[clamp((z - Z) / size, h) * w + clamp((x - X) / size, w)];
}
const COLOURS = [[0.078, 0.078, 0.026], [0.09, 0.088, 0.045], [0.042, 0.046, 0.018]];
/** the colour of the land beyond the end of the map: towns beside the strip have gardens, beside the old city everything is paved */
export const landColour = (x, z) => (besideStrip(x, z) ? COLOURS[landAt(x, z)] : [0.12, 0.12, 0.12]);
