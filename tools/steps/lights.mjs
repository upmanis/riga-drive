// Step 4: traffic lights. A junction can lie on the edge of a tile: every tile that has a part of it works out the whole, and keeps the lights that stand in the tile.
import { ROAD, BUILDING, groundOf } from '../ground.mjs'; import { readOsm } from '../osm.mjs'; import { inside, ownerOf } from '../shared.mjs'; import { roadW } from '../roads-width.mjs'; import { trafficSignals } from '../traffic/signals.mjs';
/** job: { tile, osm, groups, near: { 'i,j': ground } } */
export function run(job, get) {
  const { N, roads } = readOsm(job.osm), key = job.tile.join(), lights = trafficSignals({ roads, N, roadW, inside, groups: job.groups }).filter(q => ownerOf(...q.p).join() === key), { samp, groundH } = groundOf(new Map(Object.entries(job.near).map(([k, f]) => [k, get(f)]))), insts = {}, circles = [];
  for (const { p, d, W, both, phase } of lights) for (const side of both ? [1] : [1, -1]) { // a post at the right-hand kerb, in one-way streets on both sides
    const v = [-d[1] * side, d[0] * side]; for (let k = 1; k < W + 5; k += .25) { const x = p[0] + v[0] * k + d[0], z = p[1] + v[1] * k + d[1], r = samp(ROAD, x, z); if (r > -.45) continue; if (r > -1.6 && samp(BUILDING, x, z) < -.4) { (insts['signal' + phase] ||= []).push({ x, y: groundH(x, z), z, yaw: Math.atan2(-d[0], -d[1]), s: [1, 1, 1], tint: [1, 1, 1], seed: 0 }); circles.push(x, z, .12); } break; } }
  return { parts: { list: { insts, segs: new Float32Array(), segK: [], circles: new Float32Array(circles), cirK: Array(circles.length / 3).fill(1), lights: [] }, stops: lights }, meta: { stats: { lights: lights.length }, kinds: Object.keys(insts) } };
}
