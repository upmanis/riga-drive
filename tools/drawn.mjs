// How the game draws a sign of src/signs.json, told by the colour of its corners.
import { readFileSync } from 'node:fs';
const LIST = JSON.parse(readFileSync(new URL('../src/signs.json', import.meta.url)));
/** r: place of the sign in the picture. White for a painted picture, or which colours its layers have, see layerInks() in src/signs.ts. */
export function drawn(r) { const k = LIST.findIndex(({ rect: [x, y, w, h] }) => r[0] >= x && r[1] >= y && r[0] < x + w && r[1] < y + h); return LIST[k]?.inks ? [0, k / 255, 0] : [1, 1, 1]; }
