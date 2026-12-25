// The tram lines for the game, one list for the whole map: where each line runs, its stops, and the traffic lights it waits at. Those are the lights of the cars, on the same clock (lightsAt in src/traffic.ts).
import { readFileSync } from 'node:fs'; import { tracksOf } from './tramway.mjs';
const { lines: LINES, stops: STOPS } = JSON.parse(readFileSync(new URL('../data/tram-lines.json', import.meta.url)));
const STEP = 2 /* metres between points */, dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** N: points of the map; Wy: its ways; lights: from trafficSignals; under(x, z): is there a bridge above
 *  → [{ ref, to, p: places every 2 m in fiftieths of a metre, the first one as it is and then the change of the change, low: [from, to] parts below a bridge, stops: [metres], lights: [[metres, phase]], then: the line it goes on as at its last stop }] */
export function tramLines({ N, Wy, inside, lights, under }) {
  const out = [], tracks = tracksOf(Wy.values(), w => w.nodes.map(n => N.get(n).p)); for (const { ref, to, ways } of LINES) {
    // the ways in a row, each along its smooth line; where one begins in the middle of the other, only the part that is used
    let run = []; for (const id of ways) { const w = Wy.get(id); if (!tracks.has(w)) continue; const l = tracks.get(w).map(([x, z, k]) => ({ x, z, id: k === undefined ? 0 : w.nodes[k], low: !(w.tags.bridge && w.tags.bridge !== 'no') && !!under(x, z) })).flatMap((q, i, l) => { const a = l[i - 1], n = a ? Math.ceil(dist([a.x, a.z], [q.x, q.z]) / 4) : 1; return [...Array.from({ length: n - 1 }, (_, k) => ({ x: a.x + (q.x - a.x) * (k + 1) / n, z: a.z + (q.z - a.z) * (k + 1) / n, id: 0, low: q.low })), q]; }); // close together, so that the line ends at the very edge of the map
      if (run.length) { const j = l.findIndex(q => q.id && q.id === run.at(-1).id); if (j >= 0) l.splice(0, j + 1); else { const i = run.findLastIndex(q => q.id === l[0].id); if (i >= 0) run.length = i; else if (dist([run.at(-1).x, run.at(-1).z], [l[0].x, l[0].z]) > 3) { console.warn(`tram ${ref} to ${to}: a gap before way ${id}`); if (run.length > 60) break; run = []; } } } run.push(...l); }
    const parts = [[]]; for (const q of run) if (inside([q.x, q.z])) parts.at(-1).push(q); else if (parts.at(-1).length) parts.push([]);
    for (const part of parts) { if (part.length < 2) continue; const S = [0]; for (let i = 1; i < part.length; i++) S.push(S[i - 1] + dist([part[i - 1].x, part[i - 1].z], [part[i].x, part[i].z])); const L = S.at(-1); if (L < 150) continue; const n = Math.floor(L / STEP), P = [], low = []; let i = 0;
      for (let k = 0; k <= n; k++) { const s = k * STEP; while (i < part.length - 2 && S[i + 1] < s) i++; const t = (s - S[i]) / (S[i + 1] - S[i] || 1), a = part[i], b = part[i + 1]; P.push([a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]); if (a.low) { if (low.at(-1)?.[1] >= s - STEP * 1.5) low.at(-1)[1] = s; else low.push([s, s]); } }
      const stops = part.flatMap((q, i) => q.id in STOPS ? [Math.round(S[i])] : []).filter((s, i, l) => !i || s - l[i - 1] > 30); out.push({ ref, to, P, low, stops, lights: lightsOf(P, lights) }); } }
  // at a terminus inside the map the tram goes back as the same line in the other direction
  out.forEach(l => { const e = l.P.at(-1); if (!inside(e, 20)) return; const k = out.findIndex(q => q !== l && q.ref === l.ref && dist(q.P[0], e) < 4); if (k >= 0) l.then = k; });
  return out.map(({ P, ...l }) => { const q = P.flatMap(p => p.map(v => Math.round(v * 50))); return { ...l, p: q.map((v, i) => i < 2 ? v : i < 4 ? v - q[i - 2] : v - 2 * q[i - 2] + q[i - 4]) }; });
}
/** Where the front of a tram stops: beside the cars that go the same way, or before a street that it crosses while the cars there have red. */
function lightsOf(P, lights) {
  const found = [], grid = new Map(), key = (x, z) => Math.floor(x / 40) + ',' + Math.floor(z / 40); P.forEach((p, i) => { const k = key(...p); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); });
  for (const q of lights) { const [x, z] = q.p, ids = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) ids.push(...grid.get(key(x + a * 40, z + b * 40)) ?? []);
    let along = null, across = null; for (const i of ids) { if (i + 1 >= P.length) continue; const a = P[i], b = P[i + 1], l = dist(a, b) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], c = u[0] * q.d[0] + u[1] * q.d[1], dx = a[0] - x, dz = a[1] - z, f = dx * q.d[0] + dz * q.d[1], side = Math.abs(dx * q.d[1] - dz * q.d[0]);
      if (c > .8 && Math.abs(f) <= STEP && side < q.W / 2 + 7 && (!along || side < along.side)) along = { s: i * STEP, side }; if (Math.abs(c) < .6 && f > 1 && f < 28 && side < q.W / 2 + 1 && (!across || i * STEP < across.s)) across = { s: i * STEP, c: Math.abs(c) }; }
    if (along) found.push({ s: along.s, phase: q.phase, with: true }); else if (across) found.push({ s: Math.max(0, across.s - 5), phase: q.phase ^ 1, with: false, c: across.c }); }
  found.sort((a, b) => a.s - b.s); const mine = found.filter(f => f.with).filter((f, i, l) => !i || f.s - l[i - 1].s > 12), rest = found.filter(f => !f.with && !mine.some(m => (m.phase >> 1) === (f.phase >> 1) && f.s - m.s > -14 && f.s - m.s < 45)), more = [];
  for (const f of rest) { const g = more.at(-1); if (g && f.s - g.s < 40) { if (f.c < g.c) g.phase = f.phase, g.c = f.c; } else more.push({ ...f }); }
  return onePerJunction([...mine, ...more].sort((a, b) => a.s - b.s)).map(f => [f.s, f.phase]);
}
/** Of two lights at one junction only the first counts: at the second a tram would stand across the junction while the others have green.
 *  Only a light that stays can take away the next one. Otherwise a light 60 m on, at another junction, would go because of one in between that is gone itself. */
export function onePerJunction(lights) {
  const kept = [];
  for (const f of lights) if (!kept.some(e => e.phase === f.phase && f.s - e.s < 45)) kept.push(f);
  return kept;
}
