import { boulevard } from './boulevard.mjs';
import { entrance } from './entrance.mjs';
import { rest } from './rest.mjs';

function build({ mesh, ground, rings, lo, base, put }) {
  const ctx = { mesh, ground, rings, lo, base, put, lights: [], walls: [], circles: [], shells: [] };
  boulevard(ctx);
  entrance(ctx);
  rest(ctx);
  return { lights: ctx.lights, walls: ctx.walls, circles: ctx.circles, shells: ctx.shells };
}

export default { id: 18687787, replaces: 'building', build };
