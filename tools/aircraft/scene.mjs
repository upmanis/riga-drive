// Everything on the aprons as meshes, for tools/aircraft/draw.mjs.
import { groundT } from '../terrain.mjs';
import { cfgOf, models } from './index.mjs';
import { bridges, things } from './stands.mjs';

export async function scene([x, z], reach) {
  const list = [],
    made = {};
  const add = (kind, at, yaw, k) => {
    const d = Math.hypot(at[0] - x, at[1] - z);
    if (d > reach) return;
    const l = (made[kind] ??= models(kind)),
      c = cfgOf(kind);
    let m = l[d < c.far ? 0 : d < c.mid ? 1 : 2];
    if (k !== 1) {
      m = Object.assign(Object.create(Object.getPrototypeOf(m)), { v: m.v.slice(), i: m.i });
      for (let j = 1; j < m.v.length; j += 14) m.v[j] *= k;
    }
    list.push({ m, x: at[0], y: groundT(...at), z: at[1], yaw });
  };
  for (const t of things()) add(t.kind, t.at, t.yaw, t.k);
  for (const b of bridges()) add('bridge_' + b.id, b.turn, 0, 1);
  return { list, ground: p => groundT(...p) };
}
