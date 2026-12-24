// Compares the ground of the last build with points of the laser scan that were left out when data/terrain.bin was made.
//   LIDAR=folder HOLD=points.json node tools/fetch-terrain.mjs && npm run city && node tools/check-terrain.mjs points.json
import { readFileSync } from 'node:fs'; import { readWorld } from './world-files.mjs';
if (!process.argv[2]) throw new Error('Name the file with the points that were left out');
const W = readWorld(), [X0, Z0] = W.head.origin, [w, h] = W.head.size, all = [], road = [];
for (const [x, z, y] of JSON.parse(readFileSync(process.argv[2]))) { if (x < X0 + 1 || z < Z0 + 1 || x > X0 + w - 2 || z > Z0 + h - 2 || W.field(2, x, z) > -.6) continue; const f = W.field(0, x, z), t = Math.min(1, Math.max(0, (f + .12) / .24)), g = W.land(x, z) + W.head.kerb * (1 - t * t * (3 - 2 * t)) /* groundH in src/world.ts */; const e = [g - y, x, z]; all.push(e); if (f > .5) road.push(e); }
for (const [name, l] of [['everywhere', all], ['on roads', road]]) { if (!l.length) throw new Error('no points'); const a = l.map(e => Math.abs(e[0])).sort((p, q) => p - q), at = p => (a[Math.min(a.length - 1, a.length * p | 0)] * 100).toFixed(1); console.log(name, a.length, 'points; too high by', (l.reduce((s, e) => s + e[0], 0) / l.length * 100).toFixed(1), 'cm on average; off by less than', at(.5), 'cm (half),', at(.95), 'cm (95 %),', at(.99), 'cm (99 %), at most', at(1), 'cm'); }
console.log('worst places', all.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 8).map(e => e.map(v => v.toFixed(1)).join(' ')).join(' | '));
