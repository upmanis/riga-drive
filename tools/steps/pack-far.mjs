// The file with the simple versions of a block of tiles, for the distance.
import { packFar } from '../world-files.mjs';
export const run = ({ tiles }, get) => ({ parts: { file: packFar(tiles.map(([i, j, far]) => ({ i, j, far: get(far) }))) }, meta: {} });
