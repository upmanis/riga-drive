// The file the game loads first: the shared models, and everything there is to know about the whole city.
import { packed } from '../world-files.mjs';
export const run = ({ head, models }, get) => ({ parts: { file: packed(head, [get(models)]) }, meta: {} });
