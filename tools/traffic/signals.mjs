// Traffic lights, from the map: one post and one stopping place for every road that leads into a junction with signals.
// Phase = 2 * offset of the junction (0 to 3) + group; the two groups of a junction are never green together. src/traffic.ts runs the clock.
import { hash } from '../shared.mjs';
const WIDE = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street']);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), END = 40 /* metres of road looked at before a junction */;
const forLights = w => WIDE.has(w.tags.highway) && !w.tags.tunnel;
/** Sorts the points with signals into junctions, each a chain of points less than 50 m apart, by ascending number of the point. */
export function junctionsOf({ N, roads, inside }) {
  const used = new Set(roads.filter(forLights).flatMap(w => w.nodes)), lit = [...N.values()].filter(n => n.tags.highway === 'traffic_signals' && used.has(n.id) && inside(n.p, 5)), grid = new Map(), at = (p, a = 0, b = 0) => (Math.floor(p[0] / 50) + a) + ',' + (Math.floor(p[1] / 50) + b), seen = new Set(), out = [];
  for (const n of lit) { const k = at(n.p); (grid.get(k) ?? grid.set(k, []).get(k)).push(n); }
  for (const first of lit) { if (seen.has(first)) continue; const group = [first]; seen.add(first); for (const g of group) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const n of grid.get(at(g.p, a, b)) ?? []) if (!seen.has(n) && dist(n.p, g.p) < 50) { seen.add(n); group.push(n); } out.push(group.map(n => n.id).sort((a, b) => a - b)); }
  return out;
}
/** → [{ p: where the front of a car stops, d: its direction of travel, W: width of the road, both: two-way, phase }] */
/** groups: the signals of each junction, as lists of points of the map, from junctionsOf. roads: every street within 64 m of them. */
export function trafficSignals({ roads, N, roadW, inside, groups }) {
  const cars = roads.filter(forLights), links = new Map(), widest = new Map(); // links: the legal ways to arrive at a point
  const link = (from, to, w) => (links.get(to) ?? links.set(to, []).get(to)).push({ from, w }), ends = new Map();
  for (const w of cars) w.nodes.forEach((id, i) => { if (!N.get(id)) return; widest.set(id, Math.max(widest.get(id) ?? 0, roadW(w.tags))); ends.set(id, (ends.get(id) ?? 0) + (i === 0 || i === w.nodes.length - 1 ? 1 : 2)); if (!i || !N.get(w.nodes[i - 1])) return; const one = w.tags.oneway ?? (w.tags.junction === 'roundabout' ? 'yes' : 'no'), a = w.nodes[i - 1]; if (one !== '-1') link(a, id, w); if (one !== 'yes') link(id, a, w); });
  const out = []; for (const ids of groups) { const group = ids.map(i => N.get(i));
    const found = []; for (const n of group) { const knot = ends.get(n.id) !== 2, way = n.tags['traffic_signals:direction']; for (const { from, w } of links.get(n.id) ?? []) { const k = w.nodes.indexOf(n.id), forward = w.nodes[k - 1] === from; if (!knot && way && (way === 'forward') !== forward) continue;
        const line = [n.p, N.get(from).p]; let L = dist(...line), last = n.id, at = from, cross = -1; while (true) { if (cross < 0 && N.get(at).tags.highway === 'crossing') cross = L; if (L > END || ends.get(at) !== 2) break; const go = links.get(at)?.find(q => q.from !== last); if (!go) break; last = at; at = go.from; line.push(N.get(at).p); L += dist(line.at(-2), line.at(-1)); }
        if (knot && L < 22) continue; // the short pieces inside a wide junction have no lights of their own
        const back = knot ? Math.min(L - 1, Math.max(widest.get(n.id) / 2 + 3.5, cross > 0 && cross < 20 ? cross + 3.4 : 0)) : 0; let s = back, i = 0; while (i < line.length - 2 && s > dist(line[i], line[i + 1])) s -= dist(line[i], line[++i]); const a = line[i], b = line[i + 1], l = dist(a, b) || 1, d = [(a[0] - b[0]) / l, (a[1] - b[1]) / l], p = [b[0] - a[0], b[1] - a[1]].map((v, j) => a[j] + v * s / l);
        if (!inside(p, 5) || found.some(q => dist(q.p, p) < 6 && q.d[0] * d[0] + q.d[1] * d[1] > .8)) continue; found.push({ p, d, W: roadW(w.tags), both: !['yes', '-1'].includes(w.tags.oneway) }); } }
    if (!found.length) continue; const offset = hash('junction', ids[0]) % 4, axis = found.reduce((a, b) => b.W > a.W ? b : a).d; for (const f of found) out.push({ ...f, phase: offset * 2 + +(Math.abs(f.d[0] * axis[0] + f.d[1] * axis[1]) < .7) }); }
  return out;
}
/** Marks on each lane where it stops: lane.stop = [metres from its start, phase]. */
export function stopLanes(lanes, signals) { for (const l of lanes) { let s = 0, best = 0; for (let i = 0; i + 3 < l.p.length; i += 2) { const a = [l.p[i] / 20, l.p[i + 1] / 20], b = [l.p[i + 2] / 20, l.p[i + 3] / 20], L = dist(a, b) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], end = i + 5 > l.p.length; for (const q of signals) { const x = q.p[0] - a[0], z = q.p[1] - a[1], t = x * u[0] + z * u[1], o = Math.abs(x * u[1] - z * u[0]); if (u[0] * q.d[0] + u[1] * q.d[1] < .8 || o > q.W / 2 + .5 || t < 0 || t > L && !(end && t < L + 6)) continue; best = s + Math.min(t, L); l.stop = [+best.toFixed(1), q.phase]; } s += L; } } }
