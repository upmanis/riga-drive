// Where a house, a wall or a trunk stands on the ground: rain leaves dirt there and little light gets in.
// The ground shader darkens these places, see streetGround in src/scene/street.wgsl.
import { isBarrier } from '../osm.mjs';
import { X0, Z0 } from '../shared.mjs';
import { WALLS } from '../terrain.mjs';

const NEAR = 0.6 /* metres from the foot that are told apart */,
  FREE = -3.15,
  AT = -4;

/** Writes into the row for water, which no longer says anything 3 metres from it:
 *  -3.15 where nothing stands within NEAR metres, down to -4 at the foot.
 *  fields: 5 numbers for each half metre of the tile; water: distance to it */
export function footOf({ Wy, pts, sBld, job }, trees, fields, water) {
  const [cx, cz, cw, ch] = job.core,
    w = cw * 2,
    h = ch * 2,
    near = new Float32Array(w * h).fill(NEAR),
    set = (x, y, d) => {
      const k = y * w + x;
      if (d < near[k]) near[k] = d;
    };
  /** a wall from a to b, r thick to each side */
  const wall = (a, b, r) => {
    const R = r + NEAR,
      dx = b[0] - a[0],
      dz = b[1] - a[1];
    for (let y = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R - cz) * 2)); y < Math.min(h, (Math.max(a[1], b[1]) + R - cz) * 2); y++)
      for (let x = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - cx) * 2)); x < Math.min(w, (Math.max(a[0], b[0]) + R - cx) * 2); x++) {
        const p = [cx + (x + 0.5) / 2, cz + (y + 0.5) / 2],
          t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        set(x, y, Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) - r);
      }
  };
  for (const v of Wy.values()) {
    if (!isBarrier(v) || v.tags.barrier === 'fence') continue;
    const l = pts(v);
    for (let i = 1; i < l.length; i++) wall(l[i - 1], l[i], v.tags.barrier === 'hedge' ? 0.3 : 0.12);
  }
  for (const { p } of WALLS) for (let i = 1; i < p.length; i++) wall(p[i - 1], p[i], 0.2);
  for (const t of trees) wall([t.x, t.z], [t.x, t.z], 0.25);
  const [IX, IZ, GW] = job.win;
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++, k++) {
      const i = (Math.round((cz - Z0) * 2) - IZ / 2 + y) * (GW / 2) + Math.round((cx - X0) * 2) - IX / 2 + x,
        o = k * 5 + 2;
      if (water[i] > -3) {
        if (fields[o] === -127) fields[o] = Math.round((FREE * 127) / 4); // on a bridge
        continue;
      }
      const d = Math.max(0, Math.min(near[k], -sBld[i])),
        v = AT + ((FREE - AT) * d) / NEAR;
      fields[o] = Math.round((v * 127) / 4);
    }
}
