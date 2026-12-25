// The file the game loads first: the shared models, and everything there is to know about the whole city.
import { cornersOf } from '../planes.mjs';
import { packed } from '../world-files.mjs';
/** meshes: the ones in `models`, by name, with their places */
export const run = ({ head, models, meshes }, get) => ({ parts: { file: packed(head, [get(models)], cornersOf(meshes)) }, meta: {} });
