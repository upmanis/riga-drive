import { store } from './store.mjs';
import { glass } from './glass.mjs';
import { passage } from './passage.mjs';
import { north } from './north.mjs';

function build({ mesh, ground, rings, lo, base, put }) {
  const ctx = { mesh, ground, rings, lo, base, put, lights: [], walls: [], circles: [], shells: [] };
  store(ctx);
  glass(ctx);
  passage(ctx);
  north(ctx);
  return { lights: ctx.lights, walls: ctx.walls, circles: ctx.circles, shells: ctx.shells };
}

export default { id: 45068118, parts: [382661121], replaces: 'building', build };
